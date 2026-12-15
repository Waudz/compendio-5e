-- Desfaz a 0082: o título público volta às regras antigas (nome liberado, Nome conhecido, Alcunha) e 'publicName' deixa de ser aceita ao salvar.
-- Valores de publicName já gravados continuam nos registros, sem aparecer a ninguém.
do $$ declare f record; texto text; begin
 for f in select p.oid from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname in ('public','private','private_ficha') and p.prosrc like '%f.key not in (%''publicName'')%' loop
  execute replace(pg_get_functiondef(f.oid), '''tier'',''summary'',''publicName'')', '''tier'',''summary'')');
 end loop;
 select p.oid into f from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='public' and p.proname='codex_public_title';
 texto := replace(pg_get_functiondef(f.oid), 'when nullif(btrim(n.meta#>>''{codex,publicName}''),'''') is not null then left(btrim(n.meta#>>''{codex,publicName}''), 120) ', '');
 execute texto;
end $$;
