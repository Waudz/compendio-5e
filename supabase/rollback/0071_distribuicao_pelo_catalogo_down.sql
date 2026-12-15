-- Desfaz a 0071: remove as duas funções novas. Não altera dados (itens e moedas já entregues continuam nas fichas).
drop function if exists public.codex_grant_batch(uuid,jsonb,jsonb,uuid);
drop function if exists public.codex_grant_batch_capability();
