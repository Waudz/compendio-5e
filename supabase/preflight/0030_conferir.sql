-- Diagnóstico somente leitura da 0030 (rodar antes e depois).
select case when to_regprocedure('private.nome_exibido(text,text,text)') is null then 'antes' else 'depois' end as situacao,
       to_regprocedure('public.codex_documents(uuid)') is not null as tem_0029;
select count(*) as personagens_guiados,
       count(*) filter (where nullif(btrim(meta #>> '{identidadePublica,card,title}'), '') is not null
                          and title = left(btrim(meta #>> '{identidadePublica,card,title}'), 120)) as titulos_iguais_a_alcunha
  from public.notes where kind = 'character' and meta ->> 'guiado' = 'true';
