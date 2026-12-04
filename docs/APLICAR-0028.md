# Aplicação da migração 0028 em produção

Projeto Supabase **compendio-5e** (`gwcttjlxzelzjhbuitmi`). Aplicar **somente com autorização** do responsável.

Arquivo: `supabase/migrations/0028_itens_abertos_e_base.sql` (uma transação).

1. Backup recente.
2. Rodar `supabase/preflight/0028_conferir.sql`: as quatro funções devem dizer `antes`, `tem_0027 = true`, `ja_aplicada = false`. Com `DIVERGENTE` ou `AUSENTE`, parar.
3. Aplicar o arquivo inteiro (recusa sem a 0027 ou se já aplicado).
4. Rodar o diagnóstico de novo: quatro `depois`, `ja_aplicada = true`, mesma quantidade de fichas, 341 linhas a mais em `itens_livres` (menos as que já existissem).

Não altera inventários nem registros. Reversão: `supabase/rollback/0028_itens_abertos_e_base_down.sql`.

**Antes de aplicar**, o site funciona como antes para o jogador (não acrescenta item mágico) e a entrega identificada de item genérico não grava a base.
