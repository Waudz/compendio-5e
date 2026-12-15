-- 0080: serviço de comércio com variação ("nome neste comerciante").
-- O serviço continua com o nome original do catálogo (ex.: "Refeição modesta"); cada comerciante pode guardar, em separado, como o
-- prato ou serviço se chama ali (ex.: "Sopa de galinha"). Só acrescenta a chave opcional 'variation' (texto de 1 a 120 caracteres)
-- na lista de chaves aceitas pelo gatilho que valida os serviços (troca no texto da função existente, mantendo as mudanças das
-- migrações anteriores). Nenhum dado existente muda. Pode ser repetida sem efeito. Rollback: supabase/rollback/0080_servico_com_variacao_down.sql.
do $$ declare f record; novo text; begin
 for f in select p.oid from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname = 'private_ficha' and p.proname = 'validar_comercio' and p.prosrc not like '%''variation''%' loop
  novo := replace(pg_get_functiondef(f.oid), '''unit'',''image'')', '''unit'',''image'',''variation'')');
  novo := replace(novo, 'or length(coalesce(servico_->>''description'',''''))>8000', 'or length(coalesce(servico_->>''variation'',''''))>120 or (servico_ ? ''variation'' and jsonb_typeof(servico_->''variation'') is distinct from ''string'') or length(coalesce(servico_->>''description'',''''))>8000');
  execute novo;
 end loop;
end $$;
