-- Reverte a 0048: remove só as duas funções. As moedas já transferidas permanecem nas fichas.
drop function public.codex_coin_transfer(uuid, uuid, text, integer, uuid);
drop function public.codex_coin_transfer_capability();
