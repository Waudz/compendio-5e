begin;
drop function if exists public.codex_encounter_distribute(uuid,text,jsonb,bigint,uuid);
drop function if exists public.codex_encounter_distribution_capability();
commit;
