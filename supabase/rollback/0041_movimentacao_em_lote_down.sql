-- Reverte a 0041: remove as quatro funções. Nenhum dado é alterado; o que já foi movido continua onde está.
begin;
drop function public.codex_storage_loot_collect_batch(uuid,uuid,jsonb,text,bigint);
drop function public.codex_loot_deliver_batch(uuid,text,jsonb,bigint);
drop function public.codex_trade_batch(uuid,uuid,uuid,jsonb,boolean,uuid);
drop function public.codex_movement_capability();
commit;
