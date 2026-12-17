-- Reverte a 0097: remove a trava de montarias e veículos nas fichas. Não toca em dados.
drop trigger if exists montaria_so_no_grupo on public.character_sheets;
drop function if exists private_ficha.recusar_montaria_na_ficha();
drop function if exists private_ficha.so_no_grupo(text);
