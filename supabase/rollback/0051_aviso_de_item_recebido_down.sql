-- Reverte a 0051: remove o gatilho e os avisos de item. As fichas e os inventários não mudam.
begin;
drop trigger character_sheets_aviso_item on public.character_sheets;
drop function private_ficha.avisar_item_recebido();
drop function private_ficha.total_de_itens(jsonb);
delete from public.character_notices where kind = 'item-recebido';
alter table public.character_notices drop constraint character_notices_kind_check;
alter table public.character_notices add constraint character_notices_kind_check
  check (kind in ('renuncia', 'oferta', 'oferta-aceita', 'oferta-recusada'));
commit;
