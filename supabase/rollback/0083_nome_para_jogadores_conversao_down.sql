-- Desfaz a 0083: remove `publicName` dos NPCs. O título público volta a vir de Nome conhecido e Alcunha (que nunca foram apagados).
update public.notes n set meta = n.meta #- '{codex,publicName}'
 where n.meta #> '{codex}' ? 'publicName' and exists (select 1 from public.campaign_codex c where c.id = n.id and c.category = 'npc');
