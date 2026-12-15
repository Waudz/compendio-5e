-- Rollback da 0069: intencionalmente não remove a trava. Pela regra registrada no rollback da 0064,
-- não se restauram funções que ignoram `unlimited` (a coleta voltaria a apagar mercadoria ilimitada do comércio).
-- A 0069 não muda dados nem permissões, então não há nada a desfazer. Se for preciso voltar à definição exata da 0064,
-- reaplicar o trecho `codex_storage_loot_collect` de 0064_fluxo_comercial_recipientes.sql após revisão.
select 1;
