-- Somente leitura. Rodar antes e depois da 0031.
select to_regprocedure('private.nome_exibido(text,text,text)') is not null as tem_0030,
       to_regprocedure('public.usar_consumivel_em(uuid,text,integer,uuid,uuid)') is not null as tem_0031;
select count(*) as personagens_com_visibilidade from public.notes where meta #> '{identidadePublica,settings,visibility}' is not null;
