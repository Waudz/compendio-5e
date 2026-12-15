-- 0071: carimbo do Compêndio (desempenho). O aplicativo relia a lista inteira do Compêndio (codex_list: ~90 KB para o mestre,
-- ~45 KB para cada jogador na campanha real, ~300 ms de banco por chamada) a cada minuto em cada aparelho, mesmo sem mudança
-- nenhuma. Esta função devolve só um resumo (md5, 32 caracteres) de tudo o que a codex_list usa; o aplicativo pergunta o
-- carimbo e só baixa a lista quando ele muda. Aditiva: não cria tabela, não altera dados nem permissões existentes.
create or replace function public.codex_list_stamp(p_campaign uuid) returns text
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_member(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 -- mesmas fontes da codex_project: registro, página (título, texto, campos), vínculos, vida do NPC e existência de ficha
 return md5(concat_ws('|', public.is_master(p_campaign)::text,
  (select string_agg(md5(c::text || coalesce(n.title,'') || coalesce(n.content::text,'') || coalesce(n.meta::text,'') || coalesce(n.deleted_at::text,'')), '' order by c.id)
     from public.campaign_codex c join public.notes n on n.id=c.id where c.campaign_id=p_campaign),
  (select string_agg(md5(l::text), '' order by l.id) from public.codex_links l where l.campaign_id=p_campaign),
  (select string_agg(v.note_id::text || v.estado, ',' order by v.note_id) from public.character_life v where v.campaign_id=p_campaign),
  (select string_agg(s.character_id::text, ',' order by s.character_id) from public.character_sheets s where s.campaign_id=p_campaign)));
end $$;
revoke all on function public.codex_list_stamp(uuid) from public,anon;
grant execute on function public.codex_list_stamp(uuid) to authenticated;
