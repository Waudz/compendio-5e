-- Reverte a 0062: remove as funções e a coluna (as imagens dos recipientes se perdem).
drop function if exists public.codex_storage_image(uuid,uuid,text);
drop function if exists public.codex_storage_image_capability();
alter table public.codex_storages drop column if exists image;
