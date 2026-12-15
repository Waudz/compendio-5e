-- 0081: vínculo principal único do NPC (substitui, na prática, os "grupos de NPCs"), ligado ao local ou organização de mesmo nome,
-- e as chaves de organização do mestre `tier` (Recorrentes/Secundários/Reserva) e `summary` (resumo curto só do mestre).
-- Compatível e sem perda:
--  1. `codex_save` passa a aceitar as chaves 'tier' e 'summary' em `fields` (troca no texto da função existente, como a 0077). Nenhuma lista
--     de chaves visíveis ao jogador as inclui: o servidor nunca as devolve a quem não é mestre;
--  2. `codex_npc_groups.record_id`: o grupo (agora "vínculo") aponta para o registro do local ou organização. Na migração, cada grupo é ligado
--     ao registro de mesmo nome (sem diferenciar maiúsculas) quando há UM só candidato na campanha; o que não casar fica como nome livre;
--  3. cada NPC passa a ter no máximo um vínculo. Quem está em mais de um mantém o de menor posição; as ligações extras vão antes para a
--     tabela de cópia `codex_npc_group_members_extras` (nada é apagado sem cópia);
--  4. `codex_npc_group_members_set` passa a MOVER o NPC (tira dos outros vínculos); `codex_npc_group_link` liga/desliga o registro;
--     `codex_npc_groups_list` devolve também `record` (para o jogador, só se o registro for visível para ele).
-- Pode ser repetida sem efeito. Rollback: supabase/rollback/0081_npc_vinculo_principal_down.sql.

-- 1) chaves aceitas em fields
do $$ declare f record; texto text; feitas integer := 0; begin
 for f in select p.oid from pg_proc p join pg_namespace s on s.oid=p.pronamespace
   where s.nspname in ('public','private','private_ficha') and p.prosrc like '%f.key not in (%''recipient'',''creator'',''companion'')%'
     and p.prosrc not like '%''summary''%' loop
  texto := replace(pg_get_functiondef(f.oid), '''recipient'',''creator'',''companion'')', '''recipient'',''creator'',''companion'',''tier'',''summary'')');
  execute texto; feitas := feitas + 1;
 end loop;
 if feitas = 0 and not exists (select 1 from pg_proc p where p.prosrc like '%f.key not in (%''companion'',''tier'',''summary'')%') then
  raise exception 'migracao_0081_sem_codex_save';
 end if;
end $$;

-- 2) vínculo aponta para o registro
alter table public.codex_npc_groups add column if not exists record_id uuid references public.notes(id) on delete set null;

update public.codex_npc_groups g set record_id = m.rid
  from (select g2.id as gid, (array_agg(n.id))[1] as rid
          from public.codex_npc_groups g2
          join public.campaign_codex c on c.campaign_id = g2.campaign_id and c.category in ('location','organization') and c.deleted_at is null
          join public.notes n on n.id = c.id and n.deleted_at is null and lower(btrim(n.title)) = lower(btrim(g2.name))
         where g2.record_id is null
         group by g2.id having count(*) = 1) m
 where g.id = m.gid;

-- 3) um vínculo por NPC, guardando as ligações extras
create table if not exists public.codex_npc_group_members_extras (
  group_id uuid not null, npc_id uuid not null, position int not null default 0, saved_at timestamptz not null default now(),
  primary key (group_id, npc_id)
);
alter table public.codex_npc_group_members_extras enable row level security;
revoke all on public.codex_npc_group_members_extras from public, anon, authenticated;

with ordem as (
  select gm.group_id, gm.npc_id, gm.position,
         row_number() over (partition by gm.npc_id order by g.position, g.name, g.created_at, g.id) as n
    from public.codex_npc_group_members gm join public.codex_npc_groups g on g.id = gm.group_id)
insert into public.codex_npc_group_members_extras(group_id, npc_id, position)
select group_id, npc_id, position from ordem where n > 1 on conflict do nothing;

delete from public.codex_npc_group_members gm
 using public.codex_npc_group_members_extras x
 where x.group_id = gm.group_id and x.npc_id = gm.npc_id;

create unique index if not exists codex_npc_group_members_um_vinculo on public.codex_npc_group_members(npc_id);

-- 4) funções
create or replace function public.codex_npc_group_members_set(p_campaign uuid, p_id uuid, p_npcs uuid[]) returns void language plpgsql security definer set search_path = '' as $$
declare lista uuid[];
begin
  if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  if not exists (select 1 from public.codex_npc_groups where id = p_id and campaign_id = p_campaign) then raise exception 'grupo_inexistente' using errcode = 'P0002'; end if;
  select coalesce(array_agg(x order by n), '{}') into lista from (select x, min(n) as n from unnest(coalesce(p_npcs, '{}')) with ordinality as t(x, n) group by x) s;
  if cardinality(lista) > 300 then raise exception 'limite_de_integrantes'; end if;
  if exists (select 1 from unnest(lista) x where not exists (select 1 from public.campaign_codex c where c.id = x and c.campaign_id = p_campaign and c.category = 'npc' and c.deleted_at is null)) then
    raise exception 'npc_invalido';
  end if;
  delete from public.codex_npc_group_members where group_id = p_id;
  -- o vínculo é único: quem entra aqui sai dos outros
  delete from public.codex_npc_group_members gm using public.codex_npc_groups g
   where g.id = gm.group_id and g.campaign_id = p_campaign and gm.npc_id = any(lista);
  insert into public.codex_npc_group_members(group_id, npc_id, position) select p_id, x, n - 1 from unnest(lista) with ordinality as t(x, n);
  update public.codex_npc_groups set updated_at = now() where id = p_id;
end $$;
revoke all on function public.codex_npc_group_members_set(uuid, uuid, uuid[]) from public, anon;
grant execute on function public.codex_npc_group_members_set(uuid, uuid, uuid[]) to authenticated;

-- Liga o vínculo a um local ou organização da campanha (p_record nulo = nome livre).
create or replace function public.codex_npc_group_link(p_campaign uuid, p_id uuid, p_record uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  if p_record is not null and not exists (select 1 from public.campaign_codex c where c.id = p_record and c.campaign_id = p_campaign and c.category in ('location','organization') and c.deleted_at is null) then
    raise exception 'registro_invalido';
  end if;
  update public.codex_npc_groups set record_id = p_record, updated_at = now() where id = p_id and campaign_id = p_campaign;
  if not found then raise exception 'grupo_inexistente' using errcode = 'P0002'; end if;
end $$;
revoke all on function public.codex_npc_group_link(uuid, uuid, uuid) from public, anon;
grant execute on function public.codex_npc_group_link(uuid, uuid, uuid) to authenticated;

create or replace function public.codex_npc_groups_list(p_campaign uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare master boolean;
begin
  if auth.uid() is null or not public.is_member(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  master := public.is_master(p_campaign);
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'visibility', g.visibility, 'members', m.ids,
             'record', case when master or exists (select 1 from public.campaign_codex r where r.id = g.record_id and r.visible and r.deleted_at is null) then g.record_id end) order by g.position, g.name)
      from public.codex_npc_groups g
      cross join lateral (
        select coalesce(jsonb_agg(gm.npc_id order by gm.position), '[]'::jsonb) as ids
          from public.codex_npc_group_members gm
          join public.campaign_codex c on c.id = gm.npc_id and c.deleted_at is null and c.category = 'npc'
          join public.notes n on n.id = c.id and n.deleted_at is null
         where gm.group_id = g.id and (master or c.visible)) m
     where g.campaign_id = p_campaign and (master or (g.visibility = 'jogadores' and jsonb_array_length(m.ids) > 0))), '[]'::jsonb);
end $$;
revoke all on function public.codex_npc_groups_list(uuid) from public, anon;
grant execute on function public.codex_npc_groups_list(uuid) to authenticated;
