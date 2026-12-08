begin;
lock table private_ficha.comercios in access exclusive mode;
-- Depois do primeiro uso, a reversão exige restaurar itens, preços e vínculos.
do $$ begin
  if exists (select 1 from private_ficha.comercios c where c.origem_preservada is not null
    or exists (select 1 from private_ficha.comercio_ofertas a where a.comercio=c.id)) then
    raise exception 'ofertas_existentes';
  end if;
end $$;
drop function public.codex_converter_estoques(uuid);
create or replace function private_ficha.origens_comerciais(p_campaign uuid,p_comercio uuid)
returns table (id uuid, nome text, itens jsonb)
language sql stable security invoker set search_path='' as $$
  with vinculos as (
    select c.id,c.category,n.title
    from private_ficha.comercio_vinculos v
    join public.campaign_codex c on c.id=v.registro
    join public.notes n on n.id=c.id
    where v.comercio=p_comercio and c.campaign_id=p_campaign and c.deleted_at is null
  )
  select v.id,v.title,coalesce(s.draft->'inventory',i.items,'[]'::jsonb)
  from vinculos v
  left join public.character_sheets s on s.character_id=v.id and s.campaign_id=p_campaign
  left join public.codex_npc_inventory i on i.note_id=v.id
  where v.category='npc'
  union all
  select d.id,d.name,d.items from public.codex_storages d
  where d.campaign_id=p_campaign and d.kind in ('deposito','inventario_local')
    and exists (select 1 from vinculos v where v.id in (d.location_id,d.note_id))
$$;
alter table private_ficha.comercios drop column origem_preservada;
commit;
