-- Reversão da 0072: remove só a função do carimbo. O aplicativo volta a reler a lista inteira do Compêndio a cada minuto.
drop function if exists public.codex_list_stamp(uuid);
