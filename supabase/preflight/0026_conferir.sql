-- Conferência da 0026. SOMENTE LEITURA. Não mostra nomes nem segredos.
-- ANTES: pre_requisitos_ok = sim e ja_aplicada = não; guarde as linhas "digital_*". DEPOIS: ok_* = sim e as digitais IGUAIS.
select 'pre_requisitos_ok' as item, case when to_regclass('public.codex_npc_inventory') is not null
   and to_regprocedure('public.codex_reveal(uuid,uuid,int,boolean,text[],jsonb,jsonb)') is not null
   and to_regprocedure('public.codex_save(uuid,uuid,int,jsonb)') is not null and to_regprocedure('public.codex_project(uuid,boolean)') is not null
   and to_regprocedure('public.codex_public_title(uuid)') is not null and to_regprocedure('public.codex_holders(uuid,uuid)') is not null
   and to_regprocedure('public.can_read_note(uuid)') is not null then 'sim' else 'não' end as valor
union all select 'ja_aplicada', case when exists(select 1 from information_schema.columns where table_schema='public' and table_name='campaign_codex' and column_name='knowledge_level') then 'sim' else 'não' end
union all select 'registros', count(*)::text from public.campaign_codex
union all select 'digital_conhecimento', coalesce(md5(string_agg(id::text||':'||visible::text||':'||array_to_string(array(select unnest(revealed) order by 1),','), '|' order by id)),'vazio') from public.campaign_codex
union all select 'digital_vinculos', coalesce(md5(string_agg(id::text||':'||revealed::text, '|' order by id)),'vazio') from public.codex_links
union all select 'ok_funcoes_so_autenticado', case when (select coalesce(bool_and(has_function_privilege('authenticated',p.oid,'execute') and not has_function_privilege('anon',p.oid,'execute')),false)
   from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('codex_compendium_capability','codex_knowledge_set','codex_discovery_object','codex_diary_link','codex_diary_links_for','codex_npc_loot_collect')) then 'sim' else 'não' end
union all select 'ok_diario_sem_acesso_direto', case when to_regclass('public.codex_diary_links') is not null and not has_table_privilege('authenticated','public.codex_diary_links','select,insert,update,delete') then 'sim' else 'não' end;
