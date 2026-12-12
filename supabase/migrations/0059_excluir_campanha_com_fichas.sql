-- 0059: exclusão de campanha que tem fichas de personagem. APLICADA E VERIFICADA EM PRODUÇÃO (12/12/2026, versão 20261212013611); não reaplicar.
-- Causa: character_sheets.campaign_id (0007) e (character_id, campaign_id) -> notes (0008) são ON DELETE RESTRICT. O DELETE direto em
-- public.campaigns falha com 23503 assim que existe uma ficha (aventureiro ou NPC com ficha), mesmo sendo o mestre; o aplicativo mostrava
-- só "Não foi possível concluir a operação".
-- Correção: função do mestre que remove as fichas da campanha e depois a campanha (o resto continua em cascata, como antes).
--  * só o mestre da campanha (is_master); sem permissão não revela se a campanha existe;
--  * não altera tabela, política, restrição nem dado existente; as restrições RESTRICT continuam protegendo a exclusão de uma única nota;
--  * arquivos do Storage não são removidos aqui.
begin;

create function public.delete_campaign(p_campaign uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_campaign is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  delete from public.character_sheets where campaign_id = p_campaign;
  delete from public.campaigns where id = p_campaign;
  if not found then raise exception 'campanha_inexistente' using errcode = 'P0002'; end if;
end $$;
revoke all on function public.delete_campaign(uuid) from public, anon;
grant execute on function public.delete_campaign(uuid) to authenticated;

commit;
