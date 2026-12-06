# Aplicar a 0032 (posse não é permissão de leitura)

Requer a 0029. Não altera dados.

1. Conferir que `select to_regprocedure('public.codex_documents(uuid)');` não é nulo.
2. Executar `supabase/migrations/0032_documentos_leitura.sql` no SQL Editor do projeto de produção.
3. Conferir: um jogador com o exemplar de um documento não liberado deixa de ler o conteúdo; um documento liberado continua legível.

Reversão: `supabase/rollback/0032_documentos_leitura_down.sql`.
