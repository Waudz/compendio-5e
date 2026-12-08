-- Inventário físico próprio de um local. As linhas e vendas legadas ficam intactas.
begin;

alter table public.codex_storages drop constraint codex_storages_kind_check;
alter table public.codex_storages add constraint codex_storages_kind_check
  check (kind in ('deposito', 'estoque', 'inventario_local'));

create unique index codex_storages_inventario_local
  on public.codex_storages (campaign_id, location_id)
  where kind = 'inventario_local';

create function private_ficha.validar_inventario_local() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if tg_op = 'UPDATE' then
    if old.kind = 'inventario_local' then
      if new.kind <> old.kind or new.note_id is not null
        or (new.location_id is distinct from old.location_id
          and (new.location_id is not null or exists(select 1 from public.notes where id=old.location_id))) then
        raise exception 'inventario_de_local_fixo';
      end if;
      return new;
    end if;
    if new.kind = 'inventario_local' then raise exception 'inventario_de_local_fixo'; end if;
  end if;

  if new.kind = 'inventario_local' and (
    new.note_id is not null or not exists(
      select 1 from public.campaign_codex c join public.notes n on n.id=c.id
      where c.id=new.location_id and c.campaign_id=new.campaign_id and c.category='location'
        and c.deleted_at is null
        and n.meta->'codex'->>'type' in (
          'Floresta','Montanha','Rio','Lago','Deserto','Caverna','Rua','Praça','Taverna','Bar','Hospedaria',
          'Loja','Oficina','Castelo','Fortaleza','Torre','Templo','Residência','Ruína','Masmorra','Acampamento',
          'Esconderijo','Estrada','Pântano','Cemitério','Ponte','Biblioteca','Porto','Fazenda','Prisão','Mina',
          'Estabelecimento','Construção','Outro'
        )
    )
  ) then raise exception 'local_sem_inventario'; end if;
  return new;
end $$;
revoke all on function private_ficha.validar_inventario_local() from public, anon, authenticated;

create trigger codex_storages_validar_inventario_local
  before insert or update of kind, note_id, location_id on public.codex_storages
  for each row execute function private_ficha.validar_inventario_local();

create function public.codex_location_inventory_capability() returns boolean
language sql stable security invoker set search_path='' as $$ select true $$;
revoke all on function public.codex_location_inventory_capability() from public, anon;
grant execute on function public.codex_location_inventory_capability() to authenticated;

commit;
