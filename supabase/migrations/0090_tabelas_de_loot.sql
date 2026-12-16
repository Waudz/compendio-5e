-- 0090: tabelas de loot aleatório das criaturas do Bestiário, por campanha. APLICADA em produção em 16/12.
-- Aditiva: só cria uma tabela nova (e uma função de versão); nenhum dado existente é lido ou alterado.
--  * `campaign_loot_tables`: uma linha por campanha com o JSON das tabelas e uma versão (mesmo contrato dos encontros: gravação otimista);
--  * só o mestre da campanha lê e grava (RLS); jogadores nunca veem as tabelas.
-- Rollback: supabase/rollback/0090_tabelas_de_loot_down.sql (apaga só esta tabela e esta função).
begin;

create table public.campaign_loot_tables (
  campaign_id uuid primary key references public.campaigns(id) on delete cascade,
  state jsonb not null default '{"tabelas":{}}'::jsonb,
  version bigint not null default 1 check (version between 1 and 9007199254740991),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint campaign_loot_tables_state_content check (jsonb_typeof(state) = 'object' and jsonb_typeof(state -> 'tabelas') = 'object' and octet_length(state::text) <= 262144)
);

create function public.guard_campaign_loot_tables_version() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if TG_OP = 'INSERT' then
    if new.version <> 1 then raise exception 'loot_versao_inicial_invalida'; end if;
  elsif new.version <> old.version + 1 then
    raise exception 'loot_versao_invalida';
  end if;
  new.updated_at := clock_timestamp();
  return new;
end $$;
revoke all on function public.guard_campaign_loot_tables_version() from public, anon, authenticated;
create trigger campaign_loot_tables_version before insert or update on public.campaign_loot_tables
  for each row execute function public.guard_campaign_loot_tables_version();

alter table public.campaign_loot_tables enable row level security;
revoke all on table public.campaign_loot_tables from public, anon, authenticated;
grant select on table public.campaign_loot_tables to authenticated;
grant insert (campaign_id, state, version) on table public.campaign_loot_tables to authenticated;
grant update (state, version) on table public.campaign_loot_tables to authenticated;

create policy campaign_loot_tables_master_select on public.campaign_loot_tables
  for select to authenticated using ((select auth.uid()) is not null and public.is_master(campaign_id));
create policy campaign_loot_tables_master_insert on public.campaign_loot_tables
  for insert to authenticated with check ((select auth.uid()) is not null and public.is_master(campaign_id));
create policy campaign_loot_tables_master_update on public.campaign_loot_tables
  for update to authenticated
  using ((select auth.uid()) is not null and public.is_master(campaign_id))
  with check ((select auth.uid()) is not null and public.is_master(campaign_id));
commit;
