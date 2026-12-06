-- Reverte a 0040: remove as três funções. Nenhum dado é alterado; recompensas já coletadas continuam nos encontros.
begin;
drop function public.codex_storage_loot_collect(uuid,uuid,text,text,int,uuid,text,bigint,text);
drop function public.codex_storage_link(uuid,uuid,uuid,uuid);
drop function public.codex_storage_capability();
commit;
