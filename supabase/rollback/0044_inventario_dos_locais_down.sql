begin;
lock table public.codex_storages in access exclusive mode;
do $$ begin
  if exists (select 1 from public.codex_storages where kind='inventario_local') then
    raise exception 'inventarios_de_local_existentes';
  end if;
end $$;

drop function public.codex_location_inventory_capability();
drop trigger codex_storages_validar_inventario_local on public.codex_storages;
drop function private_ficha.validar_inventario_local();
drop index public.codex_storages_inventario_local;
alter table public.codex_storages drop constraint codex_storages_kind_check;
alter table public.codex_storages add constraint codex_storages_kind_check check (kind in ('deposito','estoque'));
commit;
