-- Desfaz a 0092: devolve a leitura do jogador ao que era (só campos liberados pelo mestre).
begin;
do $$ declare f record; texto text; begin
 for f in select p.oid from pg_proc p join pg_namespace s on s.oid=p.pronamespace
   where s.nspname='public' and p.proname='codex_project' and pg_get_functiondef(p.oid) like '%f.key=''companion''%' loop
  texto := replace(pg_get_functiondef(f.oid), 'f where f.key=any(c.revealed) or (f.key=''companion'' and c.category=''npc'' and f.value=to_jsonb(''sim''::text)))', 'f where f.key=any(c.revealed))');
  execute texto;
 end loop;
end $$;
commit;
