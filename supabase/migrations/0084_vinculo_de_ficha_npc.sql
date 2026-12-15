-- 0084: vínculo (grupo de NPCs) também para personagem que virou NPC pelo ciclo de vida (private_ficha.ciclo, state 'npc'), como a Sofia.
-- Antes só registros de NPC (campaign_codex, category 'npc') podiam entrar num vínculo; a Sofia é uma ficha de personagem e era recusada ('npc_invalido').
--  1. `codex_npc_group_members_set` aceita também ids de personagem com ciclo 'npc' da mesma campanha (a tabela de integrantes já aponta para notes);
--  2. `codex_npc_groups_list` passa a listar esses integrantes: o mestre vê todos; o jogador só vê quem está visível (registro visível ou ciclo.visivel,
--     que nasce falso). Nenhum dado existente muda e nada fica visível por esta migração.
-- Pode ser repetida sem efeito. Rollback: supabase/rollback/0084_vinculo_de_ficha_npc_down.sql.

create or replace function public.codex_npc_group_members_set(p_campaign uuid, p_id uuid, p_npcs uuid[]) returns void language plpgsql security definer set search_path = '' as $$
declare lista uuid[];
begin
  if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  if not exists (select 1 from public.codex_npc_groups where id = p_id and campaign_id = p_campaign) then raise exception 'grupo_inexistente' using errcode = 'P0002'; end if;
  select coalesce(array_agg(x order by n), '{}') into lista from (select x, min(n) as n from unnest(coalesce(p_npcs, '{}')) with ordinality as t(x, n) group by x) s;
  if cardinality(lista) > 300 then raise exception 'limite_de_integrantes'; end if;
  -- registro de NPC ou personagem que virou NPC pelo ciclo de vida (ex.: Sofia)
  if exists (select 1 from unnest(lista) x where not exists (select 1 from public.campaign_codex c where c.id = x and c.campaign_id = p_campaign and c.category = 'npc' and c.deleted_at is null)
      and not exists (select 1 from private_ficha.ciclo ci join public.notes nn on nn.id = ci.character_id and nn.deleted_at is null where ci.character_id = x and ci.campaign_id = p_campaign and ci.state = 'npc')) then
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
          join public.notes n on n.id = gm.npc_id and n.deleted_at is null
          left join public.campaign_codex c on c.id = gm.npc_id and c.deleted_at is null and c.category = 'npc'
          left join private_ficha.ciclo ci on ci.character_id = gm.npc_id and ci.campaign_id = p_campaign and ci.state = 'npc'
         where gm.group_id = g.id and (c.id is not null or ci.character_id is not null) and (master or coalesce(c.visible, ci.visivel, false))) m
     where g.campaign_id = p_campaign and (master or (g.visibility = 'jogadores' and jsonb_array_length(m.ids) > 0))), '[]'::jsonb);
end $$;
revoke all on function public.codex_npc_groups_list(uuid) from public, anon;
grant execute on function public.codex_npc_groups_list(uuid) to authenticated;

-- 3) Sofia Romanov (ficha de personagem em estado NPC) entra no mesmo vínculo do irmão, Alexei Romanov. Só insere se ela ainda não tem vínculo
--    e se ambos existem na mesma campanha; não toca em visibilidade, nível de conhecimento nem em nenhum outro dado. Repetir não duplica.
insert into public.codex_npc_group_members(group_id, npc_id, position)
select gm.group_id, ci.character_id, coalesce((select max(x.position) + 1 from public.codex_npc_group_members x where x.group_id = gm.group_id), 0)
  from private_ficha.ciclo ci
  join public.notes alexei on alexei.campaign_id = ci.campaign_id and alexei.deleted_at is null and lower(btrim(alexei.title)) = 'alexei romanov'
  join public.codex_npc_group_members gm on gm.npc_id = alexei.id
 where ci.character_id = '505daaa2-5774-4199-93bc-be1e040396e9' and ci.state = 'npc'
   and not exists (select 1 from public.codex_npc_group_members s where s.npc_id = ci.character_id)
 limit 1
on conflict do nothing;
