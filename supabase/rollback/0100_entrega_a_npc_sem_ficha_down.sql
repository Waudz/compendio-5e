-- Reverte a 0100: apaga só as duas funções novas. Itens e moedas já entregues a NPCs ficam nos inventários deles.
drop function if exists public.codex_grant_batch_npc(uuid, jsonb, jsonb, uuid);
drop function if exists public.codex_grant_batch_npc_capability();
