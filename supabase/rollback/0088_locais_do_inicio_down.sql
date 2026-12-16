-- Desfaz a 0088: apaga a lista de locais do Início (só ela; nenhum registro é tocado).
begin;
drop function if exists public.codex_home_locations_save(uuid, text[]);
drop function if exists public.codex_home_locations_list(uuid);
drop function if exists public.codex_home_locations_capability();
drop table if exists public.codex_home_locations;
commit;
