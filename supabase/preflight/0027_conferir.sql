-- Conferência da 0027. SOMENTE LEITURA. Não mostra nomes nem segredos.
-- ANTES: pre_requisitos_ok = sim e ja_aplicada = não; guarde as linhas "digital_*". DEPOIS: ok_* = sim e as digitais IGUAIS.
select 'pre_requisitos_ok' as item, case when to_regprocedure('public.codex_knowledge_set(uuid,uuid,int,text,text[],jsonb,jsonb)') is not null
   and to_regclass('public.codex_diary_links') is not null and to_regprocedure('public.codex_grant_item(uuid,uuid,text,integer,jsonb,uuid)') is not null
   and to_regclass('private_ficha.mascaras') is not null then 'sim' else 'não (aplique a 0026 antes)' end as valor
union all select 'ja_aplicada', case when to_regclass('public.campaign_known_items') is not null then 'sim' else 'não' end
union all select 'registros', count(*)::text from public.campaign_codex
union all select 'fichas', count(*)::text from public.character_sheets
union all select 'digital_conhecimento', coalesce(md5(string_agg(id::text||':'||visible::text||':'||array_to_string(array(select unnest(revealed) order by 1),','), '|' order by id)),'vazio') from public.campaign_codex
union all select 'digital_vinculos', coalesce(md5(string_agg(id::text||':'||revealed::text, '|' order by id)),'vazio') from public.codex_links
union all select 'digital_inventarios', coalesce(md5(string_agg(character_id::text||':'||coalesce(draft->'inventory','[]'::jsonb)::text, '|' order by character_id)),'vazio') from public.character_sheets
union all select 'ok_funcoes_so_autenticado', case when (select count(*)=14 and bool_and(has_function_privilege('authenticated',p.oid,'execute') and not has_function_privilege('anon',p.oid,'execute'))
   from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('codex_items_capability','codex_discovery_images','codex_discovery_image_set','codex_discovery_person','codex_object_give','codex_object_attach','codex_discovery_save','codex_objects_for','codex_known_items','codex_item_knowledge_set','codex_identify_instance','codex_attune','codex_mask_update','codex_loot_deliver')) then 'sim' else 'não' end
union all select 'ok_tabelas_sem_acesso_direto', case when to_regclass('public.campaign_known_items') is not null
   and not has_table_privilege('authenticated','public.campaign_known_items','select,insert,update,delete')
   and not has_table_privilege('authenticated','public.campaign_discovery_images','select,insert,update,delete') then 'sim' else 'não' end;
