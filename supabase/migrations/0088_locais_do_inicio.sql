-- 0088: locais em destaque no Início da campanha, escolhidos pelo mestre e iguais para todos. PROPOSTA, NÃO APLICADA. Requer 0015.
-- Aditiva: só cria uma tabela e três funções; nenhum registro, vínculo, ficha ou conhecimento é lido para alterar nem reescrito.
--  * `codex_home_locations`: a lista (ordenada) de locais que o mestre quer ver no Início de todos; sem acesso direto das tabelas (só pelas funções);
--  * `codex_home_locations_list`: qualquer membro lê a lista; o jogador só recebe os locais que a própria lista do Compêndio já lhe entrega
--    (`codex_visible`), então um local oculto nunca aparece nem denuncia a sua existência;
--  * `codex_home_locations_save`: só o mestre grava a lista inteira; aceita apenas locais da campanha, descarta repetidos e inválidos (máx. 12).
-- Rollback: supabase/rollback/0088_locais_do_inicio_down.sql (apaga só esta tabela e estas funções).
begin;

create table public.codex_home_locations (
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  location_id uuid not null references public.notes(id) on delete cascade,
  position int not null default 0,
  primary key (campaign_id, location_id)
);
alter table public.codex_home_locations enable row level security;
revoke all on public.codex_home_locations from public, anon, authenticated;

create function public.codex_home_locations_capability() returns boolean language sql stable security invoker set search_path = '' as $$ select true $$;
revoke all on function public.codex_home_locations_capability() from public, anon;
grant execute on function public.codex_home_locations_capability() to authenticated;

create function public.codex_home_locations_list(p_campaign uuid) returns text[] language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_member(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  return coalesce((select array_agg(h.location_id::text order by h.position)
                     from public.codex_home_locations h
                    where h.campaign_id = p_campaign and (public.is_master(p_campaign) or public.codex_visible(h.location_id))), '{}');
end $$;
revoke all on function public.codex_home_locations_list(uuid) from public, anon;
grant execute on function public.codex_home_locations_list(uuid) to authenticated;

create function public.codex_home_locations_save(p_campaign uuid, p_ids text[]) returns void language plpgsql security definer set search_path = '' as $$
declare limpa uuid[];
begin
  if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  select coalesce(array_agg(s.id order by s.n), '{}') into limpa
    from (select t.x::uuid as id, min(t.n) as n
            from unnest(coalesce(p_ids, '{}')) with ordinality as t(x, n)
            join public.campaign_codex c on t.x ~ '^[0-9a-f-]{36}$' and c.id::text = t.x and c.campaign_id = p_campaign and c.category = 'location' and c.deleted_at is null
           group by t.x) s;
  if cardinality(limpa) > 12 then raise exception 'limite_de_locais'; end if;
  delete from public.codex_home_locations where campaign_id = p_campaign;
  insert into public.codex_home_locations(campaign_id, location_id, position)
    select p_campaign, x, n::int from unnest(limpa) with ordinality as t(x, n);
end $$;
revoke all on function public.codex_home_locations_save(uuid, text[]) from public, anon;
grant execute on function public.codex_home_locations_save(uuid, text[]) to authenticated;

commit;
