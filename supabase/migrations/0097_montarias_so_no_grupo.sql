-- 0097: animais de montaria e veículos (cavalo, mula, carroça, carruagem, barco…) não entram no inventário de um personagem.
-- Só ficam no inventário do grupo (0074). Trava no banco, para valer mesmo que a tela seja contornada.
-- Aditiva: um gatilho novo em character_sheets. Nada existente é reescrito nem apagado.
-- Quem já tem um desses itens na ficha continua com ele: a trava só recusa AUMENTAR a quantidade total deles.
-- Selas, arreios, ração e estadia não entram na regra.

create function private_ficha.so_no_grupo(p_item text) returns boolean language sql immutable set search_path = '' as $$
  select p_item = any (array['camel','donkey','elephant','mastiff','mule','pony','horse-draft','horse-riding','warhorse',
    'carriage','cart','chariot','wagon','sled','rowboat','keelboat','longship','galley','sailing-ship','warship'])
$$;

create function private_ficha.recusar_montaria_na_ficha() returns trigger language plpgsql security definer set search_path = '' as $$
declare antes bigint := 0; depois bigint := 0;
begin
  select coalesce(sum(coalesce((e ->> 'quantity')::bigint, 1)), 0) into depois
    from jsonb_array_elements(private_ficha.lista(new.draft -> 'inventory')) e
   where private_ficha.so_no_grupo(e ->> 'itemId') or private_ficha.so_no_grupo(e ->> 'baseItemId');
  if depois = 0 then return new; end if;
  if tg_op = 'UPDATE' then
    select coalesce(sum(coalesce((e ->> 'quantity')::bigint, 1)), 0) into antes
      from jsonb_array_elements(private_ficha.lista(old.draft -> 'inventory')) e
     where private_ficha.so_no_grupo(e ->> 'itemId') or private_ficha.so_no_grupo(e ->> 'baseItemId');
  end if;
  if depois > antes then raise exception 'montaria_so_no_grupo' using errcode = '23514'; end if;
  return new;
end $$;
revoke all on function private_ficha.recusar_montaria_na_ficha() from public, anon, authenticated;
revoke all on function private_ficha.so_no_grupo(text) from public, anon, authenticated;
create trigger montaria_so_no_grupo before insert or update of draft on public.character_sheets
  for each row execute function private_ficha.recusar_montaria_na_ficha();
