-- Desfaz a 0090: apaga só a tabela de tabelas de loot e a função de versão. Nada mais é tocado.
begin;
drop table if exists public.campaign_loot_tables;
drop function if exists public.guard_campaign_loot_tables_version();
commit;
