-- Arquiva e remove as ligações em que os DOIS lados são personagens (NPC ou aventureiro).
-- Ligações com locais, organizações, documentos e descobertas não são tocadas; o Vínculo principal
-- (codex_npc_group_members) e a hierarquia de locais (kind 'located') também não.
-- As linhas removidas ficam em public.codex_links_arquivo, com a data, para restaurar depois.
create table if not exists public.codex_links_arquivo (like public.codex_links);
alter table public.codex_links_arquivo add column if not exists arquivado_em timestamptz not null default now();
alter table public.codex_links_arquivo enable row level security;
revoke all on public.codex_links_arquivo from public, anon, authenticated;
grant select on public.codex_links_arquivo to authenticated;
drop policy if exists codex_links_arquivo_mestre on public.codex_links_arquivo;
create policy codex_links_arquivo_mestre on public.codex_links_arquivo for select to authenticated using (public.is_master(campaign_id));

with alvo as (
  select l.id from public.codex_links l
  join public.notes a on a.id = l.source_id and a.kind in ('npc', 'character')
  join public.notes b on b.id = l.target_id and b.kind in ('npc', 'character')
  where not exists (select 1 from public.codex_links_arquivo x where x.id = l.id)
), copia as (
  insert into public.codex_links_arquivo select l.*, now() from public.codex_links l join alvo using (id) returning id
)
delete from public.codex_links l using copia where l.id = copia.id;
