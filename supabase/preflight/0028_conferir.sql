-- SOMENTE LEITURA. Rodar ANTES e DEPOIS de aplicar a 0028.
-- 1) ANTES: as quatro funções dizem 'antes'; DEPOIS: 'depois'. 'DIVERGENTE' ou 'AUSENTE' antes de aplicar: PARAR.
with esperado(funcao, antes, depois) as (values
  ('private_ficha.mascarar', '3ae25a852d8d9a4cedb4579802a729bf', '348538a8e76a7e30895e936cceb3295b'),
  ('public.codex_definitions_for', '786611f0f80de6a91693487d32b2e41b', 'b7a71dcf1876553d60c636f98f951908'),
  ('public.codex_grant_item', '0de49bff1eaa01b3b3e25c68ce211e01', 'ff03ea0ab8780d04c09c6a9ca3ae6235'),
  ('public.codex_loot_deliver', '10e5aafccdeaad68600955dd187156ac', '054422a095c76d5207411a046d8e554e')
), atual as (
  select n.nspname || '.' || p.proname as funcao, md5(btrim(replace(p.prosrc, chr(13), ''), E' \n\t')) as hash
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
)
select e.funcao, case when a.hash is null then 'AUSENTE' when a.hash = e.antes then 'antes' when a.hash = e.depois then 'depois' else 'DIVERGENTE' end as situacao
  from esperado e left join atual a using (funcao) order by 1;

-- 2) Pré-requisito e contagens (as fichas não mudam; a lista livre ganha os 341 itens com raridade).
select to_regprocedure('public.codex_items_capability()') is not null as tem_0027,
       to_regprocedure('public.codex_open_items_capability()') is not null as ja_aplicada,
       (select count(*) from public.character_sheets) as fichas,
       (select count(*) from private_ficha.itens_livres) as itens_livres;
