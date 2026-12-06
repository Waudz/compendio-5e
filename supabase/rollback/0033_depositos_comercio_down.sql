-- Reverte a 0033. ATENÇÃO: o conteúdo dos depósitos é apagado; esvazie-os antes.
begin;
drop function public.codex_trade(uuid,uuid,uuid,text,int,jsonb,uuid);
drop function public.codex_holder(uuid,uuid);
drop function private_ficha.guardar(uuid,text,jsonb,jsonb,uuid,text,text);
drop function private_ficha.guardador(uuid,uuid);
drop function private_ficha.pagar(jsonb,bigint,text);
drop function public.codex_storage_remove(uuid,uuid);
drop function public.codex_storage_content(uuid,uuid,int,jsonb,jsonb,jsonb);
drop function public.codex_storage_save(uuid,uuid,uuid,text,text,uuid);
drop function private_ficha.mestre(uuid);
drop function public.codex_trade_capability();
drop table public.codex_trades;
drop table public.codex_storages;
commit;
