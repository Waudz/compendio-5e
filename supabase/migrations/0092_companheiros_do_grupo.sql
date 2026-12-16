-- 0092: lista dos NPCs companheiros do grupo, legível pelo jogador. PROPOSTA, NÃO APLICADA.
-- O jogador só recebe os campos de um NPC que o mestre liberou, e a marca de companheiro (`companion` = 'sim') não é um deles; por isso o Grupo
-- da Início não mostrava NPCs companheiros ao jogador (a Sofia aparece porque a marca dela vem do ciclo de vida da ficha).
-- Aditiva e só de leitura: cria UMA função nova. Nenhuma função existente (codex_project, codex_list…), tabela, dado ou permissão é alterado.
--  * `codex_companions_list(campanha)`: devolve os ids dos NPCs marcados como companheiros; o mestre recebe todos, o jogador só os que o
--    Compêndio já lhe entrega (`codex_visible`), então um NPC oculto nunca aparece nem denuncia a sua existência.
--  * `codex_companions_capability()`: o aplicativo só usa a lista quando a função existe.
-- Sem begin/commit e sem delete (para rodar por apply_migration). Pode ser repetida sem efeito.
-- Rollback: supabase/rollback/0092_companheiros_do_grupo_down.sql (apaga só estas duas funções).

create or replace function public.codex_companions_capability() returns boolean language sql stable security invoker set search_path = '' as $$ select true $$;
revoke all on function public.codex_companions_capability() from public, anon;
grant execute on function public.codex_companions_capability() to authenticated;

create or replace function public.codex_companions_list(p_campaign uuid) returns text[] language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_member(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  return coalesce((select array_agg(c.id::text order by n.title)
                     from public.campaign_codex c
                     join public.notes n on n.id = c.id
                    where c.campaign_id = p_campaign and c.category = 'npc' and c.deleted_at is null
                      and n.meta #>> '{codex,companion}' = 'sim'
                      and (public.is_master(p_campaign) or public.codex_visible(c.id))), '{}');
end $$;
revoke all on function public.codex_companions_list(uuid) from public, anon;
grant execute on function public.codex_companions_list(uuid) to authenticated;
