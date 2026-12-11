-- 0057: fixados por usuário e campanha (Locais, NPCs e Organizações) e grupos personalizados de NPCs. PROPOSTA, NÃO APLICADA. Requer 0015 e 0017.
-- Aditiva: só cria tabelas e funções; nenhum registro, vínculo, ficha ou conhecimento é lido para alterar nem reescrito.
--  * `codex_user_pins`: a ordem dos fixados de cada usuário em cada campanha e seção; RLS: cada um só enxerga e grava a própria linha, e só se for membro;
--  * `codex_npc_groups` / `codex_npc_group_members`: grupos que o mestre organiza como quiser (um NPC pode estar em vários). Não mexem nos vínculos
--    geográficos nem organizacionais. Só o mestre lê as tabelas; o jogador recebe, por `codex_npc_groups_list`, apenas os grupos "jogadores" e, neles,
--    só os NPCs que a própria lista do Compêndio já lhe entrega (`campaign_codex.visible`);
--  * excluir um grupo apaga só o grupo e a lista de integrantes: os NPCs ficam intactos.
begin;

-- ---------------------------------------------------------------- fixados
create table public.codex_user_pins (
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  section text not null check (section in ('locais','personagens','organizacoes')),
  ids text[] not null default '{}' check (cardinality(ids) <= 200),
  updated_at timestamptz not null default now(),
  primary key (campaign_id, user_id, section)
);
alter table public.codex_user_pins enable row level security;
revoke all on public.codex_user_pins from public, anon, authenticated;
grant select, insert, update, delete on public.codex_user_pins to authenticated;
create policy pins_proprios on public.codex_user_pins for all to authenticated
  using (user_id = auth.uid() and public.is_member(campaign_id))
  with check (user_id = auth.uid() and public.is_member(campaign_id));

create function public.codex_pins_capability() returns boolean language sql stable security invoker set search_path = '' as $$ select true $$;
revoke all on function public.codex_pins_capability() from public, anon;
grant execute on function public.codex_pins_capability() to authenticated;

-- { "locais": [...], "personagens": [...], "organizacoes": [...] }: só as seções que o usuário já gravou.
create function public.codex_pins_list(p_campaign uuid) returns jsonb language plpgsql stable security invoker set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_member(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  return coalesce((select jsonb_object_agg(section, to_jsonb(ids)) from public.codex_user_pins where campaign_id = p_campaign and user_id = auth.uid()), '{}'::jsonb);
end $$;
revoke all on function public.codex_pins_list(uuid) from public, anon;
grant execute on function public.codex_pins_list(uuid) to authenticated;

-- Grava a ordem inteira de uma seção (lista vazia = nada fixado, e a linha continua existindo). Repetidos e ids inválidos são descartados.
create function public.codex_pins_save(p_campaign uuid, p_section text, p_ids text[]) returns void language plpgsql security invoker set search_path = '' as $$
declare limpa text[];
begin
  if auth.uid() is null or not public.is_member(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  if p_section is null or p_section not in ('locais','personagens','organizacoes') then raise exception 'secao_invalida'; end if;
  select coalesce(array_agg(x order by n), '{}') into limpa
    from (select x, min(n) as n from unnest(coalesce(p_ids, '{}')) with ordinality as t(x, n) where x ~ '^[0-9a-f-]{36}$' group by x) s;
  if cardinality(limpa) > 200 then raise exception 'limite_de_fixados'; end if;
  insert into public.codex_user_pins(campaign_id, user_id, section, ids) values (p_campaign, auth.uid(), p_section, limpa)
  on conflict (campaign_id, user_id, section) do update set ids = excluded.ids, updated_at = now();
end $$;
revoke all on function public.codex_pins_save(uuid, text, text[]) from public, anon;
grant execute on function public.codex_pins_save(uuid, text, text[]) to authenticated;

-- ---------------------------------------------------------------- grupos de NPCs
create table public.codex_npc_groups (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 60),
  visibility text not null default 'mestre' check (visibility in ('mestre','jogadores')),
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index codex_npc_groups_nome on public.codex_npc_groups(campaign_id, lower(btrim(name)));
create table public.codex_npc_group_members (
  group_id uuid not null references public.codex_npc_groups(id) on delete cascade,
  npc_id uuid not null references public.notes(id) on delete cascade,
  position int not null default 0,
  primary key (group_id, npc_id)
);
create index codex_npc_group_members_npc on public.codex_npc_group_members(npc_id);
alter table public.codex_npc_groups enable row level security;
alter table public.codex_npc_group_members enable row level security;
revoke all on public.codex_npc_groups, public.codex_npc_group_members from public, anon, authenticated;
grant select on public.codex_npc_groups, public.codex_npc_group_members to authenticated;
create policy grupos_do_mestre on public.codex_npc_groups for select to authenticated using (public.is_master(campaign_id));
create policy integrantes_do_mestre on public.codex_npc_group_members for select to authenticated
  using (exists (select 1 from public.codex_npc_groups g where g.id = group_id and public.is_master(g.campaign_id)));

create function public.codex_npc_groups_capability() returns boolean language sql stable security invoker set search_path = '' as $$ select true $$;
revoke all on function public.codex_npc_groups_capability() from public, anon;
grant execute on function public.codex_npc_groups_capability() to authenticated;

-- Mestre: todos os grupos e integrantes. Jogador: só grupos "jogadores", e neles só os NPCs que o Compêndio já lhe mostra.
create function public.codex_npc_groups_list(p_campaign uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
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
revoke all on function public.codex_npc_groups_list(uuid) from public, anon;
grant execute on function public.codex_npc_groups_list(uuid) to authenticated;

-- Cria (p_id nulo) ou renomeia e muda a visibilidade de um grupo.
create function public.codex_npc_group_save(p_campaign uuid, p_id uuid, p_name text, p_visibility text) returns uuid language plpgsql security definer set search_path = '' as $$
declare id_ uuid; nome text := btrim(coalesce(p_name, ''));
begin
  if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  if length(nome) not between 1 and 60 then raise exception 'nome_invalido'; end if;
  if p_visibility is null or p_visibility not in ('mestre','jogadores') then raise exception 'visibilidade_invalida'; end if;
  if p_id is null then
    if (select count(*) from public.codex_npc_groups where campaign_id = p_campaign) >= 50 then raise exception 'limite_de_grupos'; end if;
    insert into public.codex_npc_groups(campaign_id, name, visibility, position)
    values (p_campaign, nome, p_visibility, coalesce((select max(position) + 1 from public.codex_npc_groups where campaign_id = p_campaign), 0)) returning id into id_;
  else
    update public.codex_npc_groups set name = nome, visibility = p_visibility, updated_at = now() where id = p_id and campaign_id = p_campaign returning id into id_;
    if id_ is null then raise exception 'grupo_inexistente' using errcode = 'P0002'; end if;
  end if;
  return id_;
exception when unique_violation then raise exception 'nome_repetido';
end $$;
revoke all on function public.codex_npc_group_save(uuid, uuid, text, text) from public, anon;
grant execute on function public.codex_npc_group_save(uuid, uuid, text, text) to authenticated;

-- Exclui o grupo e a lista de integrantes; os NPCs não são tocados.
create function public.codex_npc_group_delete(p_campaign uuid, p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  delete from public.codex_npc_groups where id = p_id and campaign_id = p_campaign;
end $$;
revoke all on function public.codex_npc_group_delete(uuid, uuid) from public, anon;
grant execute on function public.codex_npc_group_delete(uuid, uuid) to authenticated;

create function public.codex_npc_group_order(p_campaign uuid, p_ids uuid[]) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  update public.codex_npc_groups g set position = o.n - 1 from unnest(coalesce(p_ids, '{}')) with ordinality as o(id, n) where g.id = o.id and g.campaign_id = p_campaign;
end $$;
revoke all on function public.codex_npc_group_order(uuid, uuid[]) from public, anon;
grant execute on function public.codex_npc_group_order(uuid, uuid[]) to authenticated;

-- Troca a lista de integrantes (na ordem recebida). Só entram NPCs desta campanha.
create function public.codex_npc_group_members_set(p_campaign uuid, p_id uuid, p_npcs uuid[]) returns void language plpgsql security definer set search_path = '' as $$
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
revoke all on function public.codex_npc_group_members_set(uuid, uuid, uuid[]) from public, anon;
grant execute on function public.codex_npc_group_members_set(uuid, uuid, uuid[]) to authenticated;

commit;
