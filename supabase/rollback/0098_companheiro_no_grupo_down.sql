-- Reverte a 0098: volta as duas funções ao texto da 0074. Não toca em dados.
create or replace function private_ficha.personagem_do_grupo(p_campaign uuid, p_personagem uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.character_sheets s join public.notes n on n.id = s.character_id and n.kind = 'character' and n.deleted_at is null
                  where s.character_id = p_personagem and s.campaign_id = p_campaign
                    and (s.owner_id = (select auth.uid()) or public.is_master(p_campaign)))
$$;

create or replace function public.codex_grupo(p_campaign uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare g public.codex_storages; eu uuid := (select auth.uid()); mestre boolean;
begin
  if eu is null or not public.is_member(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  mestre := public.is_master(p_campaign);
  select * into g from public.codex_storages where campaign_id = p_campaign and kind = 'grupo';
  if not found then
    insert into public.codex_storages (campaign_id, name, kind) values (p_campaign, 'Inventário do grupo', 'grupo')
      on conflict (campaign_id) where kind = 'grupo' do nothing;
    select * into g from public.codex_storages where campaign_id = p_campaign and kind = 'grupo';
  end if;
  return jsonb_build_object('id', g.id, 'name', g.name, 'items', g.items, 'coins', g.coins, 'version', g.version, 'image', g.image,
    'mounts', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'title', n.title) order by m.ord)
       from jsonb_array_elements_text(g.mounts) with ordinality m(id, ord)
       join public.campaign_codex c on c.id::text = m.id and c.campaign_id = p_campaign and c.deleted_at is null
       join public.notes n on n.id = c.id and n.deleted_at is null), '[]'::jsonb),
    'personagens', coalesce((select jsonb_agg(jsonb_build_object('id', s.character_id, 'nome', n.title,
         'items', private_ficha.lista(s.draft -> 'inventory'), 'coins', public.codex_npc_coins(s.draft -> 'currency', '{}'::jsonb)) order by n.title)
       from public.character_sheets s join public.notes n on n.id = s.character_id and n.kind = 'character' and n.deleted_at is null
       where s.campaign_id = p_campaign and (s.owner_id = eu or mestre)), '[]'::jsonb));
end $$;
