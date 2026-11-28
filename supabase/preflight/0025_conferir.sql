-- Conferência da 0025. SOMENTE LEITURA. Não mostra nomes, fichas nem segredos.
-- ANTES: pre_requisitos_ok = sim e ja_aplicada = não. DEPOIS: ja_aplicada = sim e todas as linhas ok_* = sim.
select 'pre_requisitos_ok' as item, case when
   to_regprocedure('public.codex_npc_sheet_set(uuid,uuid,int,jsonb,uuid,int,text)') is not null
   and to_regclass('public.campaign_encounters') is not null and to_regclass('public.character_sheets') is not null
   and to_regprocedure('private_ficha.lista(jsonb)') is not null and to_regprocedure('private_ficha.gravar(uuid,jsonb,uuid,text)') is not null
   and to_regprocedure('private_ficha.com_movimento(jsonb,text,text)') is not null
   and to_regprocedure('public.is_master(uuid)') is not null and to_regclass('public.campaign_codex') is not null
   and coalesce(pg_get_functiondef(to_regprocedure('private_combates.valid_campaign_encounters_state(jsonb)')) like '%''npc''%', false)
  then 'sim' else 'não' end as valor
union all select 'ja_aplicada', case when to_regclass('public.codex_npc_inventory') is not null then 'sim' else 'não' end
union all select 'ok_rls_ligada', case when coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.codex_npc_inventory')), false) then 'sim' else 'não' end
union all select 'ok_sem_escrita_direta', case when to_regclass('public.codex_npc_inventory') is not null
   and not has_table_privilege('authenticated','public.codex_npc_inventory','insert,update,delete')
   and not has_table_privilege('anon','public.codex_npc_inventory','select') then 'sim' else 'não' end
union all select 'ok_funcoes_so_autenticado', case when (select count(*) = 5 and bool_and(has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute'))
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
   and p.proname in ('codex_npc_inventory_capability','codex_npc_inventory_save','codex_npc_inventory_take','codex_npc_loot_collect','codex_npc_sheet_replace')) then 'sim' else 'não' end
union all select 'ok_auxiliares_fechados', case when (select count(*) = 6 and bool_and(not has_function_privilege('authenticated', p.oid, 'execute'))
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
   and p.proname in ('codex_npc_inventory_check','codex_npc_inventory_row','codex_npc_inventory_result','codex_npc_inventory_remove','codex_npc_inventory_done','codex_npc_coins')) then 'sim' else 'não' end;
