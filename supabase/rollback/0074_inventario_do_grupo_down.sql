-- Reverte a 0074. Recusa se algum inventário do grupo tiver itens, moedas ou montarias: devolver antes (nada é apagado sem aviso).
begin;
lock table public.codex_storages in access exclusive mode;
do $$ begin
  if exists (select 1 from public.codex_storages where kind = 'grupo' and (items <> '[]'::jsonb or mounts <> '[]'::jsonb
             or exists (select 1 from jsonb_each(coins) c where jsonb_typeof(c.value) = 'number' and (c.value #>> '{}')::numeric > 0))) then
    raise exception 'inventario_do_grupo_com_conteudo';
  end if;
end $$;
drop function public.codex_grupo_montarias(uuid, uuid[]);
drop function public.codex_grupo_consumir(uuid, text, int, jsonb, uuid);
drop function public.codex_grupo_mover(uuid, uuid, boolean, jsonb, jsonb, uuid);
drop function public.codex_grupo(uuid);
drop function private_ficha.personagem_do_grupo(uuid, uuid);
drop function public.codex_grupo_capability();
drop trigger proteger_grupo on public.codex_storages;
drop function private_ficha.proteger_grupo();
delete from public.codex_storages where kind = 'grupo';   -- vazios (conferido acima)
drop index public.codex_storages_grupo_unico;
alter table public.codex_storages drop constraint codex_storages_grupo_solto;
alter table public.codex_storages drop column mounts;
alter table public.codex_storages drop constraint codex_storages_kind_check;
alter table public.codex_storages add constraint codex_storages_kind_check check (kind in ('deposito', 'estoque', 'inventario_local'));
commit;
