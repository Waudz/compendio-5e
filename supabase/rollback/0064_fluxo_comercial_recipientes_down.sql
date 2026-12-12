-- Rollback não destrutivo: suspender novas operações e preservar vínculos, serviços e estoques. Manter proteções de ilimitado e moedas desabilitadas.
begin;
revoke execute on function public.codex_commercial_v2_capability(),public.codex_comercio_preparar(uuid,uuid),public.codex_commercial_import(uuid,uuid,int,jsonb,jsonb,jsonb,text[]),public.codex_comercio_unlimited(uuid,uuid,uuid,boolean),public.codex_storage_delete(uuid,uuid,int),public.codex_comercio_delete(uuid,uuid,int) from authenticated;
-- Retomar apenas os GRANTs finais da 0064 após revisão. Não remover colunas nem restaurar funções que ignoram unlimited.
commit;
