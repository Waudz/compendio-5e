-- Desfaz a 0104: remove só as duas funções de procura. Nenhum dado é tocado.
begin;
drop function if exists public.codex_item_search(uuid, text);
drop function if exists public.codex_item_search_capability();
commit;
