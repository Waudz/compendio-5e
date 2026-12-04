-- SOMENTE LEITURA. Rodar ANTES e DEPOIS de aplicar a 0029.
-- 1) ANTES: a função diz 'antes'; DEPOIS: 'depois'. 'DIVERGENTE' ou 'AUSENTE': PARAR.
with esperado(funcao, antes, depois) as (values
  ('public.codex_asset_access', '583f147fbf4cdbd733f18540fa01f353', '00aaf4f8618c8f934032675d048314af')
), atual as (
  select n.nspname || '.' || p.proname as funcao, md5(btrim(replace(p.prosrc, chr(13), ''), E' \n\t')) as hash
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
)
select e.funcao, case when a.hash is null then 'AUSENTE' when a.hash = e.antes then 'antes' when a.hash = e.depois then 'depois' else 'DIVERGENTE' end as situacao
  from esperado e left join atual a using (funcao) order by 1;

-- 2) Pré-requisito e contagens (nenhum dado muda na aplicação).
select to_regprocedure('public.codex_open_items_capability()') is not null as tem_0028,
       to_regprocedure('public.codex_documents(uuid)') is not null as ja_aplicada,
       (select count(*) from public.campaign_codex where category = 'discovery' and deleted_at is null) as descobertas,
       (select count(*) from public.character_sheets) as fichas;
