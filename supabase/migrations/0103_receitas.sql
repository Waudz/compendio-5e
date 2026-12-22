-- 0103 (aplicada em produção em 22/12/2026): receitas de fabricação da campanha.
-- Aditiva: cria uma tabela nova e duas funções novas; nenhum dado existente é lido ou alterado.
--  * `campaign_recipes`: uma linha por campanha com o JSON das receitas e uma versão (gravação otimista, como os encontros e o loot);
--    só o mestre da campanha lê e grava (RLS): jogadores nunca veem as receitas.
--  * `codex_craft(campanha, personagem, ingredientes, produto, operação)`: só o mestre. Gasta os ingredientes do inventário do personagem
--    e entrega o produto, tudo ou nada na mesma transação; repetir a mesma operação não faz nada a mais.
-- Rollback: supabase/rollback/0103_receitas_down.sql (apaga só esta tabela e estas funções).
begin;

create table public.campaign_recipes (
  campaign_id uuid primary key references public.campaigns(id) on delete cascade,
  state jsonb not null default '{"receitas":{}}'::jsonb,
  version bigint not null default 1 check (version between 1 and 9007199254740991),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint campaign_recipes_state_content check (jsonb_typeof(state) = 'object' and jsonb_typeof(state -> 'receitas') = 'object' and octet_length(state::text) <= 262144)
);

create function public.guard_campaign_recipes_version() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if TG_OP = 'INSERT' then
    if new.version <> 1 then raise exception 'receitas_versao_inicial_invalida'; end if;
  elsif new.version <> old.version + 1 then
    raise exception 'receitas_versao_invalida';
  end if;
  new.updated_at := clock_timestamp();
  return new;
end $$;
revoke all on function public.guard_campaign_recipes_version() from public, anon, authenticated;
create trigger campaign_recipes_version before insert or update on public.campaign_recipes
  for each row execute function public.guard_campaign_recipes_version();

alter table public.campaign_recipes enable row level security;
revoke all on table public.campaign_recipes from public, anon, authenticated;
grant select on table public.campaign_recipes to authenticated;
grant insert (campaign_id, state, version) on table public.campaign_recipes to authenticated;
grant update (state, version) on table public.campaign_recipes to authenticated;

create policy campaign_recipes_master_select on public.campaign_recipes
  for select to authenticated using ((select auth.uid()) is not null and public.is_master(campaign_id));
create policy campaign_recipes_master_insert on public.campaign_recipes
  for insert to authenticated with check ((select auth.uid()) is not null and public.is_master(campaign_id));
create policy campaign_recipes_master_update on public.campaign_recipes
  for update to authenticated
  using ((select auth.uid()) is not null and public.is_master(campaign_id))
  with check ((select auth.uid()) is not null and public.is_master(campaign_id));

-- A tela só liga o botão "Fabricar" quando esta função responde verdadeiro.
create function public.codex_craft_capability() returns boolean language sql immutable set search_path = '' as $$ select true $$;
revoke all on function public.codex_craft_capability() from public, anon;
grant execute on function public.codex_craft_capability() to authenticated;

-- p_ingredients: [{"itemId":"rope-hempen","quantity":2}, ...]; p_product: {"definition":"potion-of-healing","quantity":1}.
-- Só conta o que está no inventário SEM estar equipado e com o mesmo item (aparências não identificadas não entram).
create function public.codex_craft(p_campaign uuid, p_character uuid, p_ingredients jsonb, p_product jsonb, p_operation uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.character_sheets; lista jsonb; d jsonb; ing jsonb; linha jsonb; idx int; faltam int; tira int; tem int; produto text; qtd int; ids text[] := '{}'; id_ text; zerados int[] := '{}';
begin
  if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  if p_operation is null or jsonb_typeof(p_ingredients) <> 'array' or jsonb_array_length(p_ingredients) not between 1 and 12 or jsonb_typeof(p_product) <> 'object' then
    raise exception 'operacao_invalida' using errcode = '23514'; end if;
  produto := p_product ->> 'definition';
  if coalesce(p_product ->> 'quantity', '') !~ '^[0-9]{1,4}$' then raise exception 'operacao_invalida' using errcode = '23514'; end if;
  qtd := (p_product ->> 'quantity')::int;
  if qtd not between 1 and 1000 or coalesce(produto, '') !~ '^[a-z0-9]+([.-][a-z0-9]+)*$' or length(produto) > 200 or produto like 'unid-%' then
    raise exception 'operacao_invalida' using errcode = '23514'; end if;
  select * into s from public.character_sheets c where c.character_id = p_character and c.campaign_id = p_campaign for update;
  if not found then raise exception 'destino_invalido' using errcode = 'P0002'; end if;
  if p_operation::text = any(s.operacoes) then return; end if;
  lista := private_ficha.lista(s.draft -> 'inventory');
  for ing in select e from jsonb_array_elements(p_ingredients) e loop
    id_ := ing ->> 'itemId';
    if jsonb_typeof(ing) <> 'object' or coalesce(id_, '') !~ '^[a-z0-9]+([.-][a-z0-9]+)*$' or length(id_) > 200 or id_ like 'unid-%'
       or coalesce(ing ->> 'quantity', '') !~ '^[0-9]{1,4}$' or (ing ->> 'quantity')::int not between 1 and 1000 or id_ = any(ids) then
      raise exception 'operacao_invalida' using errcode = '23514'; end if;
    ids := ids || id_;
    faltam := (ing ->> 'quantity')::int;
    for idx in 0..jsonb_array_length(lista) - 1 loop
      exit when faltam = 0;
      linha := lista -> idx;
      continue when linha ->> 'itemId' is distinct from id_ or coalesce((linha ->> 'equipped')::boolean, false) or coalesce(linha ->> 'quantity', '') !~ '^[0-9]{1,7}$';
      tem := (linha ->> 'quantity')::int; tira := least(tem, faltam); faltam := faltam - tira;
      lista := jsonb_set(lista, array[idx::text, 'quantity'], to_jsonb(tem - tira));
      if tem - tira = 0 then zerados := zerados || idx; end if;
    end loop;
    if faltam > 0 then raise exception 'ingredientes_insuficientes' using errcode = '23514'; end if;
  end loop;
  -- tira só as linhas que ESTA fabricação zerou; o resto do inventário (inclusive linhas sem quantity ou que já estavam com 0) fica como estava
  lista := coalesce((select jsonb_agg(e order by n) from jsonb_array_elements(lista) with ordinality t(e, n) where not ((n - 1)::int = any(zerados))), '[]'::jsonb);
  d := jsonb_set(s.draft, '{inventory}', lista);
  d := private_ficha.com_movimento(d, 'Gastou ingredientes para fabricar', produto);
  perform private_ficha.gravar(p_character, d, p_operation, 'transferencia');
  perform public.codex_grant_item(p_campaign, p_character, produto, qtd, null, md5(p_operation::text || ':produto')::uuid);
end $$;
revoke all on function public.codex_craft(uuid, uuid, jsonb, jsonb, uuid) from public, anon;
grant execute on function public.codex_craft(uuid, uuid, jsonb, jsonb, uuid) to authenticated;
commit;
