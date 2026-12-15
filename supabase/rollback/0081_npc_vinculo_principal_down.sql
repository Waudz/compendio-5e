-- Desfaz a 0081: devolve as ligações extras, tira a trava de um vínculo por NPC, remove a ligação com o registro e volta as funções da 0057.
-- As chaves 'tier' e 'summary' deixam de ser aceitas ao salvar (valores já gravados continuam nos registros, sem aparecer).
drop index if exists public.codex_npc_group_members_um_vinculo;
insert into public.codex_npc_group_members(group_id, npc_id, position)
  select x.group_id, x.npc_id, x.position from public.codex_npc_group_members_extras x
   where exists (select 1 from public.codex_npc_groups g where g.id = x.group_id) and exists (select 1 from public.notes n where n.id = x.npc_id)
  on conflict do nothing;
drop function if exists public.codex_npc_group_link(uuid, uuid, uuid);
alter table public.codex_npc_groups drop column if exists record_id;
drop table if exists public.codex_npc_group_members_extras;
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
  insert into public.codex_npc_group_members(group_id, npc_id, position) select p_id, x, n - 1 from unnest(lista) with ordinality as t(x, n);
  update public.codex_npc_groups set updated_at = now() where id = p_id;
end $$;
create or replace function public.codex_npc_groups_list(p_campaign uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare master boolean;
begin
  if auth.uid() is null or not public.is_member(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  master := public.is_master(p_campaign);
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'visibility', g.visibility, 'members', m.ids) order by g.position, g.name)
      from public.codex_npc_groups g
      cross join lateral (
        select coalesce(jsonb_agg(gm.npc_id order by gm.position), '[]'::jsonb) as ids
          from public.codex_npc_group_members gm
          join public.campaign_codex c on c.id = gm.npc_id and c.deleted_at is null and c.category = 'npc'
          join public.notes n on n.id = c.id and n.deleted_at is null
         where gm.group_id = g.id and (master or c.visible)) m
     where g.campaign_id = p_campaign and (master or (g.visibility = 'jogadores' and jsonb_array_length(m.ids) > 0))), '[]'::jsonb);
end $$;
do $$ declare f record; texto text; begin
 for f in select p.oid from pg_proc p join pg_namespace s on s.oid=p.pronamespace
   where s.nspname in ('public','private','private_ficha') and p.prosrc like '%''companion'',''tier'',''summary'')%' loop
  texto := replace(pg_get_functiondef(f.oid), '''companion'',''tier'',''summary'')', '''companion'')');
  execute texto;
 end loop;
end $$;
