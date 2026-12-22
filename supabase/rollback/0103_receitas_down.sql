-- Desfaz a 0103: apaga só a tabela de receitas e as funções novas. Nenhum inventário é tocado (o que já foi fabricado continua nas fichas).
begin;
drop function if exists public.codex_craft(uuid, uuid, jsonb, jsonb, uuid);
drop function if exists public.codex_craft_capability();
drop table if exists public.campaign_recipes;
drop function if exists public.guard_campaign_recipes_version();
commit;
