-- 0058: fixados de todos os catálogos. APLICADA EM PRODUÇÃO (11/12/2026). Requer a 0057 (já aplicada).
-- Reutiliza `codex_user_pins` (uma linha por usuário, campanha e seção; RLS própria da 0057): só amplia as seções aceitas e o formato dos ids.
--  * novas seções: documentos, itens, magias, monstros, encontros (as três antigas continuam: locais, personagens, organizacoes);
--  * ids das seções novas: identificador do catálogo (ex.: slug de item, magia ou criatura) ou uuid (documentos, encontros), até 100 caracteres;
--    as três seções antigas continuam exigindo uuid;
--  * não cria tabela, não lê nem altera registros, vínculos, fichas ou conhecimento; fixar nunca muda visibilidade.
--  * as linhas existentes não são tocadas. O aplicativo sobe, uma vez por aparelho, os fixados que estavam só no navegador (sem duplicar).
begin;

alter table public.codex_user_pins drop constraint if exists codex_user_pins_section_check;
alter table public.codex_user_pins add constraint codex_user_pins_section_check
  check (section in ('locais','personagens','organizacoes','documentos','itens','magias','monstros','encontros'));

create or replace function public.codex_pins_save(p_campaign uuid, p_section text, p_ids text[]) returns void language plpgsql security invoker set search_path = '' as $$
declare limpa text[]; padrao text;
begin
  if auth.uid() is null or not public.is_member(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  if p_section is null or p_section not in ('locais','personagens','organizacoes','documentos','itens','magias','monstros','encontros') then raise exception 'secao_invalida'; end if;
  padrao := case when p_section in ('locais','personagens','organizacoes') then '^[0-9a-f-]{36}$' else '^[A-Za-z0-9_.:-]{1,100}$' end;
  select coalesce(array_agg(x order by n), '{}') into limpa
    from (select x, min(n) as n from unnest(coalesce(p_ids, '{}')) with ordinality as t(x, n) where x ~ padrao group by x) s;
  if cardinality(limpa) > 200 then raise exception 'limite_de_fixados'; end if;
  insert into public.codex_user_pins(campaign_id, user_id, section, ids) values (p_campaign, auth.uid(), p_section, limpa)
  on conflict (campaign_id, user_id, section) do update set ids = excluded.ids, updated_at = now();
end $$;
revoke all on function public.codex_pins_save(uuid, text, text[]) from public, anon;
grant execute on function public.codex_pins_save(uuid, text, text[]) to authenticated;

create function public.codex_pins_all_capability() returns boolean language sql stable security invoker set search_path = '' as $$ select true $$;
revoke all on function public.codex_pins_all_capability() from public, anon;
grant execute on function public.codex_pins_all_capability() to authenticated;

commit;
