-- Desfaz a 0092: remove só as duas funções novas. Nenhum dado é tocado.
drop function if exists public.codex_companions_list(uuid);
drop function if exists public.codex_companions_capability();
