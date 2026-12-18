-- 0100 (aplicada em produção em 18/12/2026): distribuir itens e moedas a NPC (ex.: companheiro como o Sett) que NÃO tem ficha de personagem.
-- Hoje a distribuição (`codex_grant_batch`, 0071) só grava em fichas de personagem; um NPC do Compêndio guarda o inventário em
-- `codex_npc_inventory` (0025). Esta migração só ACRESCENTA duas funções; nenhuma função, tabela, dado ou permissão existente muda.
--  * `codex_grant_batch_npc(campanha, itens, moedas, operação)`: só o mestre. Cada linha traz `character` (ficha, entregue pela função da 0071)
--    OU `npc` (NPC sem ficha, entregue aqui). Tudo na mesma transação: se algo falhar, nada é entregue. Repetir a mesma operação não entrega de novo.
--    Item igual (mesmo item, não equipado) soma na linha que já existe. NPC que tem ficha de personagem é recusado (`destino_invalido`): use `character`.
--  * `codex_grant_batch_npc_capability()`: o aplicativo só oferece NPC como destinatário quando a função existe.
-- Sem begin/commit e sem delete (para rodar por apply_migration). Rollback: supabase/rollback/0100_entrega_a_npc_sem_ficha_down.sql.

create or replace function public.codex_grant_batch_npc_capability() returns boolean language sql stable security invoker set search_path = '' as $$ select true $$;
revoke all on function public.codex_grant_batch_npc_capability() from public, anon;
grant execute on function public.codex_grant_batch_npc_capability() to authenticated;

create or replace function public.codex_grant_batch_npc(p_campaign uuid, p_items jsonb, p_coins jsonb, p_operation uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uuid_re constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  e jsonb; npc uuid; r public.codex_npc_inventory; op uuid; lista jsonb; moedas jsonb; idx int; novo jsonb; q int; def text;
  fichas_i jsonb := '[]'::jsonb; fichas_m jsonb := '[]'::jsonb; npcs uuid[];
begin
  if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  if p_operation is null or jsonb_typeof(coalesce(p_items, '[]'::jsonb)) is distinct from 'array' or jsonb_typeof(coalesce(p_coins, '[]'::jsonb)) is distinct from 'array'
     or jsonb_array_length(coalesce(p_items, '[]'::jsonb)) > 200 or jsonb_array_length(coalesce(p_coins, '[]'::jsonb)) > 50
     or jsonb_array_length(coalesce(p_items, '[]'::jsonb)) + jsonb_array_length(coalesce(p_coins, '[]'::jsonb)) = 0 then
    raise exception 'operacao_invalida' using errcode = '23514'; end if;
  -- cada linha é de uma ficha (`character`) ou de um NPC (`npc`), nunca das duas
  for e in select x from jsonb_array_elements(p_items || p_coins) x loop
    if jsonb_typeof(e) is distinct from 'object' or ((e ? 'character') = (e ? 'npc'))
       or coalesce(e->>'character', e->>'npc', '') !~ uuid_re then raise exception 'operacao_invalida' using errcode = '23514'; end if;
  end loop;
  fichas_i := coalesce((select jsonb_agg(x) from jsonb_array_elements(p_items) x where x ? 'character'), '[]'::jsonb);
  fichas_m := coalesce((select jsonb_agg(x) from jsonb_array_elements(p_coins) x where x ? 'character'), '[]'::jsonb);
  if jsonb_array_length(fichas_i) + jsonb_array_length(fichas_m) > 0 then
    perform public.codex_grant_batch(p_campaign, fichas_i, fichas_m, p_operation);
  end if;
  select array_agg(distinct (x->>'npc')::uuid) into npcs from jsonb_array_elements(p_items || p_coins) x where x ? 'npc';
  foreach npc in array coalesce(npcs, '{}'::uuid[]) loop
    op := md5(p_operation::text || ':npc:' || npc::text)::uuid;
    r := public.codex_npc_inventory_row(p_campaign, npc);
    continue when op::text = any(r.operations);   -- resposta perdida: já foi entregue por inteiro
    if exists(select 1 from public.character_sheets s where s.character_id = npc and s.campaign_id = p_campaign) then raise exception 'destino_invalido' using errcode = 'P0002'; end if;
    lista := r.items; moedas := r.coins;
    for e in select x from jsonb_array_elements(p_items) x where x->>'npc' = npc::text loop
      def := e->>'definition'; q := null;
      if jsonb_typeof(e->'quantity') is distinct from 'number' or (e->>'quantity') !~ '^[0-9]{1,4}$' then raise exception 'operacao_invalida' using errcode = '23514'; end if;
      q := (e->>'quantity')::int;
      if q not between 1 and 1000 or coalesce(def, '') !~ '^[a-z0-9]+([.-][a-z0-9]+)*$' or length(def) > 200 or def like 'unid-%' then raise exception 'operacao_invalida' using errcode = '23514'; end if;
      if def like 'custom-%' and not exists(select 1 from public.campaign_definitions d where d.campaign_id = p_campaign and d.kind = 'item' and d.definition_id = def) then
        raise exception 'definicao_inexistente' using errcode = 'P0002'; end if;
      novo := jsonb_build_object('itemId', def, 'equipped', false, 'origin', 'acquired');
      idx := (select (t.n - 1)::int from jsonb_array_elements(lista) with ordinality t(x, n)
               where (t.x - 'id' - 'quantity') = novo and jsonb_typeof(t.x->'quantity') = 'number' and (t.x->>'quantity') ~ '^[0-9]{1,7}$'
                 and (t.x->>'quantity')::int + q <= 1000000 order by t.n limit 1);
      if idx is not null then
        lista := jsonb_set(lista, array[idx::text, 'quantity'], to_jsonb((lista->idx->>'quantity')::int + q));
      else
        lista := lista || jsonb_build_array(novo || jsonb_build_object('id', gen_random_uuid()::text, 'quantity', q));
      end if;
    end loop;
    for e in select x from jsonb_array_elements(p_coins) x where x->>'npc' = npc::text loop
      if jsonb_typeof(e->'coins') is distinct from 'object'
         or exists(select 1 from jsonb_each(e->'coins') c where c.key not in ('cp','sp','ep','gp','pp') or jsonb_typeof(c.value) <> 'number' or (c.value#>>'{}') !~ '^[0-9]{1,9}$') then
        raise exception 'operacao_invalida' using errcode = '23514'; end if;
      moedas := public.codex_npc_coins(moedas, e->'coins');
    end loop;
    perform public.codex_npc_inventory_check(lista, moedas);
    update public.codex_npc_inventory set items = lista, coins = moedas where note_id = npc;
    perform public.codex_npc_inventory_done(npc, op);
  end loop;
end $$;
revoke all on function public.codex_grant_batch_npc(uuid, jsonb, jsonb, uuid) from public, anon;
grant execute on function public.codex_grant_batch_npc(uuid, jsonb, jsonb, uuid) to authenticated;
