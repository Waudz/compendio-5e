begin;
lock table private_ficha.comercios in access exclusive mode;
do $$ begin
  if exists (select 1 from private_ficha.comercios) then raise exception 'comercios_existentes'; end if;
end $$;

drop function public.codex_comercio_vender(uuid,uuid,int,uuid,jsonb,boolean,uuid);
drop function public.codex_comercio_ofertar(uuid,uuid,int,jsonb);
drop function public.codex_comercio_inventarios(uuid,uuid);
drop function public.codex_comercio_listar(uuid,uuid);
drop function public.codex_comercio_salvar(uuid,uuid,int,text,uuid[],uuid);
drop function private_ficha.origens_comerciais(uuid,uuid);
drop table private_ficha.comercio_ofertas, private_ficha.comercio_vinculos, private_ficha.comercios;
commit;
