-- 0051 (PROPOSTA, não aplicada; depende da 0021): avisa o dono quando outra pessoa põe um item na ficha dele
-- (entrega do mestre, tesouro de encontro, envio de outro jogador). O aviso não leva o nome do item: item oculto continua oculto.
begin;
alter table public.character_notices drop constraint character_notices_kind_check;
alter table public.character_notices add constraint character_notices_kind_check
  check (kind in ('renuncia', 'oferta', 'oferta-aceita', 'oferta-recusada', 'item-recebido'));

create function private_ficha.total_de_itens(p_draft jsonb) returns numeric language sql immutable set search_path = '' as $$
  select coalesce(sum(case when jsonb_typeof(i -> 'quantity') = 'number' then (i ->> 'quantity')::numeric else 1 end), 0)
    from jsonb_array_elements(case when jsonb_typeof(p_draft -> 'inventory') = 'array' then p_draft -> 'inventory' else '[]'::jsonb end) i
$$;

create function private_ficha.avisar_item_recebido() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is not null and (select auth.uid()) <> new.owner_id
     and private_ficha.total_de_itens(new.draft) > private_ficha.total_de_itens(old.draft)
     -- uma entrega com várias linhas vira um aviso só
     and not exists (select 1 from public.character_notices n where n.character_id = new.character_id and n.recipient = new.owner_id
                      and n.kind = 'item-recebido' and n.read_at is null and n.created_at > now() - interval '2 minutes') then
    perform private_ficha.avisar(new.campaign_id, new.owner_id, new.character_id, 'item-recebido',
                                 coalesce(nullif(new.draft ->> 'name', ''), 'Personagem'));
  end if;
  return null;
end $$;
revoke all on function private_ficha.avisar_item_recebido() from public, anon, authenticated;
revoke all on function private_ficha.total_de_itens(jsonb) from public, anon, authenticated;
create trigger character_sheets_aviso_item after update of draft on public.character_sheets
  for each row execute function private_ficha.avisar_item_recebido();
commit;
