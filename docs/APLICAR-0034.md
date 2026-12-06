# Aplicar a 0034 (galerias de imagens)

Requer a 0027. Aditiva: uma tabela nova (`campaign_image_gallery`) e funções `codex_gallery_*`; o padrão de cada tipo continua em `campaign_discovery_images`.

1. Conferir que `select to_regclass('public.campaign_discovery_images');` não é nulo.
2. Executar `supabase/migrations/0034_galerias_de_imagens.sql` no SQL Editor do projeto de produção.
3. Conferir: `select public.codex_gallery_capability();` retorna `true`; um jogador não consegue `select` em `campaign_image_gallery`.

Reversão: `supabase/rollback/0034_galerias_de_imagens_down.sql` (apaga as imagens da galeria; os padrões aplicados ficam).
