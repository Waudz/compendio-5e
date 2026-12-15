-- Desfaz a 0079: character_states deixa de devolver 'visible', a função sai e a coluna é removida (as marcas somem).
do $$ declare f record; begin
 for f in select p.oid from pg_proc p join pg_namespace s on s.oid=p.pronamespace
   where s.nspname = 'public' and p.proname = 'character_states' and p.prosrc like '%''visible''%' loop
  execute replace(pg_get_functiondef(f.oid), ', ''visible'', case when c.state = ''npc'' and c.visivel then true end)', ')');
 end loop;
end $$;
drop function if exists public.character_visible_set(uuid, uuid, boolean);
alter table private_ficha.ciclo drop column if exists visivel;
