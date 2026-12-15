-- Desfaz a 0077: tira 'companion' da lista de chaves de codex_save. Registros que já têm a marca continuam guardados.
do $$ declare f record; begin
 for f in select p.oid from pg_proc p join pg_namespace s on s.oid=p.pronamespace
   where s.nspname in ('public','private','private_ficha') and p.prosrc like '%f.key not in (%''recipient'',''creator'',''companion'')%' loop
  execute replace(pg_get_functiondef(f.oid), ',''companion'')', ')');
 end loop;
end $$;
