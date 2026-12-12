-- Reverte a 0060: remove só as duas funções. Nenhum dado foi alterado por elas.
drop function if exists public.codex_transfer_all(uuid,uuid,uuid,jsonb,jsonb,uuid);
drop function if exists public.codex_transfer_all_capability();
