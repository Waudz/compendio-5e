-- Desfaz a 0080: o gatilho volta a recusar a chave 'variation'. Serviços que já a tenham passam a ser recusados ao serem salvos de novo:
-- antes de aplicar, remova a chave dos serviços (update public.codex_storages set services = (select coalesce(jsonb_agg(s - 'variation'), '[]') from jsonb_array_elements(services) s) where services::text like '%variation%').
do $$ declare f record; novo text; begin
 for f in select p.oid from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname = 'private_ficha' and p.proname = 'validar_comercio' and p.prosrc like '%''variation''%' loop
  novo := replace(pg_get_functiondef(f.oid), '''unit'',''image'',''variation'')', '''unit'',''image'')');
  novo := replace(novo, 'or length(coalesce(servico_->>''variation'',''''))>120 or (servico_ ? ''variation'' and jsonb_typeof(servico_->''variation'') is distinct from ''string'') ', '');
  execute novo;
 end loop;
end $$;
