-- Desfaz a 0058. Recusa se já houver fixados das seções novas (nada é apagado por engano).
begin;
do $$ begin
  if exists (select 1 from public.codex_user_pins where section not in ('locais','personagens','organizacoes')) then
    raise exception 'ha_fixados_das_secoes_novas: exporte e remova essas linhas antes de reverter';
  end if;
end $$;
drop function public.codex_pins_all_capability();
alter table public.codex_user_pins drop constraint codex_user_pins_section_check;
alter table public.codex_user_pins add constraint codex_user_pins_section_check check (section in ('locais','personagens','organizacoes'));
create or replace function public.codex_pins_save(p_campaign uuid, p_section text, p_ids text[]) returns void language plpgsql security invoker set search_path = '' as $$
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
commit;
