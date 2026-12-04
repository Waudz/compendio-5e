# Aplicação da migração 0029 (documentos) em produção

Projeto Supabase **compendio-5e** (`gwcttjlxzelzjhbuitmi`). Requer a 0028. Aplicar **somente com autorização** do responsável.

Arquivo: `supabase/migrations/0029_documentos.sql` (uma transação).

1. Backup recente.
2. Rodar `supabase/preflight/0029_conferir.sql`: `public.codex_asset_access` deve dizer `antes`, `tem_0028 = true`, `ja_aplicada = false`. Com `DIVERGENTE` ou `AUSENTE`, parar.
3. Aplicar o arquivo inteiro (recusa sem a 0028 ou se já aplicado).
4. Rodar o diagnóstico de novo: `depois`, `ja_aplicada = true`, mesmas contagens.

O que passa a valer:

- Liberação binária pelo mestre; quem está com o exemplar lê mesmo sem liberação.
- Documento que **entra** na ficha de um personagem de jogador (entrega, transferência, loot, aquisição) fica Liberado na mesma transação. NPC não libera. Descartar, perder ou transferir depois não revoga.
- Registros parcialmente revelados e visíveis passam a ser tratados como Liberados (conteúdo inteiro). Observações do mestre nunca saem.
- **Não é retroativa:** documentos que jogadores já carregam não são liberados na aplicação; o mestre libera pelo registro.

Nenhum dado é alterado na aplicação. Reversão: `supabase/rollback/0029_documentos_down.sql` (falha se houver registro ou imagem do tipo "Bilhete").

**Antes de aplicar**, o site funciona, mas sem botão de liberação, sem aquisição de documento pelo jogador, sem proprietário visível e sem leitura de documento não liberado por quem o carrega.
