-- Desfaz a 0078: character_states deixa de devolver 'companion', a função de marcação sai e a coluna é removida (as marcas somem).
do $$ declare f record; begin
 for f in select p.oid from pg_proc p join pg_namespace s on s.oid=p.pronamespace
   where s.nspname = 'public' and p.proname = 'character_states' and p.prosrc like '%''companion''%' loop
  execute replace(pg_get_functiondef(f.oid), ', ''companion'', case when c.state = ''npc'' and c.companheiro then true end)', ')');
 end loop;
end $$;
drop function if exists public.character_companion_set(uuid, uuid, boolean);
alter table private_ficha.ciclo drop column if exists companheiro;
