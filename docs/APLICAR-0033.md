# Aplicar a 0033 (depósitos e comércio)

Requer a 0025 e a 0027. Aditiva: duas tabelas novas (`codex_storages`, `codex_trades`) e funções novas; nenhum dado existente muda.

1. Conferir que `select to_regprocedure('public.codex_npc_inventory_save(uuid,uuid,integer,jsonb,jsonb)');` não é nulo.
2. Executar `supabase/migrations/0033_depositos_comercio.sql` no SQL Editor do projeto de produção.
3. Conferir: `select public.codex_trade_capability();` retorna `true` para o mestre; um jogador não lê `codex_storages`.

Reversão: `supabase/rollback/0033_depositos_comercio_down.sql` (esvazie os depósitos antes).
