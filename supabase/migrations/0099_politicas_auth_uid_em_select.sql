-- 0099: desempenho das regras de acesso (RLS). Troca `auth.uid()` por `(select auth.uid())` em 11 políticas.
-- Quem pode ver ou mudar o quê NÃO muda: a condição é a mesma, só passa a ser calculada uma vez por consulta em vez de uma vez por linha
-- (recomendação oficial do Supabase; o verificador de desempenho apontou estas 11). Não toca em dados, tabelas, colunas nem funções.
-- Cada política mantém papel (authenticated) e comando; `alter policy` só troca as expressões. Reversível: supabase/rollback/0099_politicas_auth_uid_em_select_down.sql.

-- profiles
alter policy profiles_select on public.profiles using (id = (select auth.uid()) or public.shares_campaign(id));
alter policy profiles_update on public.profiles using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- campaign_members (texto da 0003)
alter policy members_delete on public.campaign_members using (
  (public.is_master(campaign_id) or user_id = (select auth.uid()))
  and not exists (select 1 from public.campaigns c where c.id = campaign_id and c.created_by = user_id)
);

-- notes (insert da 0004, update da 0005, delete da 0004)
alter policy notes_insert on public.notes with check (owner_id = (select auth.uid()) and (campaign_id is null or public.is_member(campaign_id)));
alter policy notes_update on public.notes using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
alter policy notes_delete on public.notes using (owner_id = (select auth.uid()));

-- note_shares
alter policy shares_select on public.note_shares using (public.is_note_owner(note_id) or (user_id = (select auth.uid()) and public.can_read_note(note_id)));
alter policy shares_delete on public.note_shares using (public.is_note_owner(note_id) or user_id = (select auth.uid()));

-- codex_notifications (texto da 0017)
alter policy codex_notifications_read on public.codex_notifications using (recipient = (select auth.uid()) and public.codex_visible(entry_id));
alter policy codex_notifications_seen on public.codex_notifications
  using (recipient = (select auth.uid()) and public.codex_visible(entry_id))
  with check (recipient = (select auth.uid()) and public.codex_visible(entry_id));

-- codex_user_pins
alter policy pins_proprios on public.codex_user_pins
  using (user_id = (select auth.uid()) and public.is_member(campaign_id))
  with check (user_id = (select auth.uid()) and public.is_member(campaign_id));
