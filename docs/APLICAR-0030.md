# Aplicação da migração 0030 (nome ou alcunha) em produção

Projeto Supabase **compendio-5e** (`gwcttjlxzelzjhbuitmi`). Requer a 0029. Aplicar **somente com autorização** do responsável.

Arquivo: `supabase/migrations/0030_nome_ou_alcunha.sql` (uma transação).

1. Backup recente.
2. Rodar `supabase/preflight/0030_conferir.sql`: `antes` e `tem_0029 = true`. Anotar a contagem.
3. Aplicar o arquivo inteiro (recusa sem a 0029 ou se já aplicado).
4. Rodar o diagnóstico de novo: `depois`; o mesmo total de personagens guiados.

O que muda:

- O título público (usado em transferências, vínculos, posse de documentos e avisos) passa a ser o nome; alcunha só quando escolhida.
- Títulos de personagens já derivados da alcunha são recalculados. Os gatilhos de `notes` ficam desligados só nessa transação, para não mudar visibilidade, metadados nem datas.
- `codex_save` aceita o campo `nameDisplay` dos NPCs.

**Antes de aplicar**, o site já mostra o nome nas telas que leem a ficha ou o cartão e salva a preferência dos personagens; salvar um NPC com preferência diferente de "Nome" é recusado pelo banco, e telas alimentadas pelo título do servidor continuam com a alcunha.

Reversão: `supabase/rollback/0030_nome_ou_alcunha_down.sql`.
