-- 0063 rollback: manutenção necessária. Preserva colunas, serviços e configurações para reaplicação futura.
begin;
revoke execute on function public.codex_services_capability(), public.codex_commercial_content(uuid,uuid,int,jsonb,text[]),public.codex_commercial_create(uuid,uuid,text,uuid,jsonb,jsonb,jsonb,text[],text),public.codex_service_charge(uuid,uuid,int,text,jsonb,jsonb,uuid) from authenticated;
-- Mantém as proteções contra entrega gratuita de estoque ilimitado; não remover colunas nem registros. Para retomar, reaplicar somente os GRANTs da 0063 após revisão.
commit;
