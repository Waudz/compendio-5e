-- 0056: o retrato da ficha de um NPC (bucket `campaign-assets`) deixa de ser legível por jogadores. Quem pode vê-lo recebe a cópia do
-- registro (`codex-assets`), controlada pela chave `image` do conhecimento. Aditiva: não apaga, não move nem altera arquivos ou fichas.
begin;

-- Todo arquivo que já foi retrato de NPC continua restrito, mesmo que a ficha troque de imagem depois.
create table private.retratos_de_npc (
  nome text primary key,
  campaign_id uuid not null references public.campaigns(id) on delete cascade
);
revoke all on private.retratos_de_npc from public, anon, authenticated;

create function private.guardar_retrato_de_npc(p_character uuid) returns void
language sql security definer set search_path = '' as $$
  insert into private.retratos_de_npc(nome, campaign_id)
  select split_part(substr(s.draft ->> 'portrait', 9), '#', 1), s.campaign_id
    from public.character_sheets s join public.notes n on n.id = s.character_id
   where s.character_id = p_character and n.kind = 'npc' and s.draft ->> 'portrait' like 'storage:%'
  on conflict (nome) do nothing
$$;
revoke all on function private.guardar_retrato_de_npc(uuid) from public, anon, authenticated;

create function private.retrato_de_npc_da_ficha() returns trigger language plpgsql security definer set search_path = '' as $$
begin perform private.guardar_retrato_de_npc(new.character_id); return null; end $$;
create trigger retrato_de_npc_da_ficha after insert or update of draft on public.character_sheets
  for each row execute function private.retrato_de_npc_da_ficha();

-- aventureiro que passa a ser NPC (0021)
create function private.retrato_de_npc_da_nota() returns trigger language plpgsql security definer set search_path = '' as $$
begin perform private.guardar_retrato_de_npc(new.id); return null; end $$;
create trigger retrato_de_npc_da_nota after update of kind on public.notes
  for each row when (new.kind = 'npc') execute function private.retrato_de_npc_da_nota();

insert into private.retratos_de_npc(nome, campaign_id)
select split_part(substr(s.draft ->> 'portrait', 9), '#', 1), s.campaign_id
  from public.character_sheets s join public.notes n on n.id = s.character_id
 where n.kind = 'npc' and s.draft ->> 'portrait' like 'storage:%'
on conflict (nome) do nothing;

-- Retrato de aventureiro é público: o mesmo arquivo usado por um aventureiro continua visível.
create function public.retrato_de_npc(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.retratos_de_npc r where r.nome = p_name)
    and not exists (select 1 from public.character_sheets s join public.notes n on n.id = s.character_id
                     where n.kind = 'character' and n.deleted_at is null
                       and split_part(s.draft ->> 'portrait', '#', 1) = 'storage:' || p_name)
$$;
revoke all on function public.retrato_de_npc(text) from public, anon;
grant execute on function public.retrato_de_npc(text) to authenticated;

alter policy campaign_assets_select on storage.objects
  using (bucket_id = 'campaign-assets' and case
    when name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then public.is_member(((storage.foldername(name))[1])::uuid)
         and (public.is_master(((storage.foldername(name))[1])::uuid) or not public.retrato_de_npc(name))
    else false end);

commit;
