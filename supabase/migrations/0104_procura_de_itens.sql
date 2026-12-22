-- 0104 (aplicada em produção em 22/12/2026): procura de itens por local. Só acrescenta duas funções; nenhuma tabela, dado ou permissão existente muda.
--  * `codex_item_search(campanha, item)`: só o mestre. Devolve onde o item (mesmo itemId, aparência não identificada fica de fora) está agora:
--    em fichas de personagem, em inventários de NPC e em recipientes/comércios (`codex_storages`), com quantidade, preço (só comércio), se o estoque é ilimitado e o local ligado.
--    Nada que esteja na lixeira aparece: nota excluída de personagem, NPC, dono ou local do recipiente.
--    Só leitura; nada é gravado.
--  * `codex_item_search_capability()`: o app só oferece a procura quando a função existe.
-- Rollback: supabase/rollback/0104_procura_de_itens_down.sql.
begin;

create function public.codex_item_search_capability() returns boolean language sql immutable set search_path = '' as $$ select true $$;
revoke all on function public.codex_item_search_capability() from public, anon;
grant execute on function public.codex_item_search_capability() to authenticated;

create function public.codex_item_search(p_campaign uuid, p_item text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  if coalesce(p_item, '') !~ '^[a-z0-9]+([.-][a-z0-9]+)*$' or length(p_item) > 200 or p_item like 'unid-%' then raise exception 'operacao_invalida' using errcode = '23514'; end if;
  select coalesce(jsonb_agg(x order by x ->> 'tipo', x ->> 'nome'), '[]'::jsonb) into r from (
    -- recipientes e comércios (estoque = comércio)
    select jsonb_build_object('tipo', case when s.kind = 'estoque' then 'comercio' else 'recipiente' end, 'id', s.id, 'nome', s.name,
        'dono', (select n.title from public.notes n where n.id = s.note_id), 'local', (select n.title from public.notes n where n.id = s.location_id), 'localId', s.location_id,
        'ilimitado', exists (select 1 from jsonb_array_elements(s.items) i where i ->> 'itemId' = p_item and (i ->> 'id') = any(s.unlimited)),
        'quantidade', (select coalesce(sum((i ->> 'quantity')::int), 0) from jsonb_array_elements(s.items) i where i ->> 'itemId' = p_item and coalesce(i ->> 'quantity', '') ~ '^[0-9]{1,7}$'),
        'preco', (select s.prices -> (i ->> 'id') from jsonb_array_elements(s.items) i where i ->> 'itemId' = p_item and s.prices ? (i ->> 'id') limit 1)) as x
      from public.codex_storages s
     where s.campaign_id = p_campaign and exists (select 1 from jsonb_array_elements(s.items) i where i ->> 'itemId' = p_item)
       and not exists (select 1 from public.notes d where d.id in (s.note_id, s.location_id) and d.deleted_at is not null)
    union all
    -- inventários de NPC sem ficha
    select jsonb_build_object('tipo', 'npc', 'id', v.note_id, 'nome', n.title,
        'quantidade', (select coalesce(sum((i ->> 'quantity')::int), 0) from jsonb_array_elements(v.items) i where i ->> 'itemId' = p_item and coalesce(i ->> 'quantity', '') ~ '^[0-9]{1,7}$'))
      from public.codex_npc_inventory v join public.notes n on n.id = v.note_id
     where v.campaign_id = p_campaign and n.deleted_at is null and exists (select 1 from jsonb_array_elements(v.items) i where i ->> 'itemId' = p_item)
    union all
    -- fichas de personagem
    select jsonb_build_object('tipo', 'personagem', 'id', c.character_id, 'nome', coalesce(nullif(c.draft ->> 'name', ''), 'Personagem'),
        'quantidade', (select coalesce(sum((i ->> 'quantity')::int), 0) from jsonb_array_elements(private_ficha.lista(c.draft -> 'inventory')) i where i ->> 'itemId' = p_item and coalesce(i ->> 'quantity', '') ~ '^[0-9]{1,7}$'))
      from public.character_sheets c join public.notes cn on cn.id = c.character_id
     where c.campaign_id = p_campaign and cn.deleted_at is null and exists (select 1 from jsonb_array_elements(private_ficha.lista(c.draft -> 'inventory')) i where i ->> 'itemId' = p_item)
  ) t;
  return r;
end $$;
revoke all on function public.codex_item_search(uuid, text) from public, anon;
grant execute on function public.codex_item_search(uuid, text) to authenticated;
commit;
