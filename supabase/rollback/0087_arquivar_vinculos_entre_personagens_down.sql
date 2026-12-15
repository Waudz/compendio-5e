-- Restaura as ligações entre personagens arquivadas pela 0087 (as que ainda não existem de volta) e esvazia o arquivo.
-- Só restaura se os dois personagens ainda existirem; o par único (campanha, lado menor, lado maior) evita duplicar.
insert into public.codex_links (id, campaign_id, source_id, target_id, relation, kind, inverse, revealed, role, by_owner)
select a.id, a.campaign_id, a.source_id, a.target_id, a.relation, a.kind, a.inverse, a.revealed, a.role, a.by_owner
from public.codex_links_arquivo a
where exists (select 1 from public.notes n where n.id = a.source_id) and exists (select 1 from public.notes n where n.id = a.target_id)
on conflict do nothing;
drop table if exists public.codex_links_arquivo;
