-- 0082: "Nome para jogadores" do NPC (chave `publicName` em fields), no lugar de Nome conhecido + Alcunha.
-- Compatível e sem perda: NENHUM dado e NENHUMA visibilidade muda. `publicName` nasce vazio em todos os registros.
--  1. `codex_save` passa a aceitar a chave 'publicName' (troca no texto da função existente, como a 0081);
--  2. `codex_public_title` ganha uma regra nova, DEPOIS da regra do nome liberado e ANTES das antigas:
--       nome liberado          -> nome real (igual a hoje);
--       publicName preenchido  -> publicName (novo; vazio em todos os registros hoje);
--       Nome conhecido liberado, Alcunha liberada, nenhum -> exatamente como hoje (continuam valendo, nada é removido).
--     Como `publicName` está vazio, o título que cada jogador recebe é idêntico ao de antes desta migração.
-- Pode ser repetida sem efeito. Rollback: supabase/rollback/0082_nome_para_jogadores_down.sql.

do $$ declare f record; texto text; feitas integer := 0; begin
 for f in select p.oid from pg_proc p join pg_namespace s on s.oid=p.pronamespace
   where s.nspname in ('public','private','private_ficha') and p.prosrc like '%f.key not in (%''tier'',''summary'')%'
     and p.prosrc not like '%''publicName''%' loop
  texto := replace(pg_get_functiondef(f.oid), '''tier'',''summary'')', '''tier'',''summary'',''publicName'')');
  execute texto; feitas := feitas + 1;
 end loop;
 if feitas = 0 and not exists (select 1 from pg_proc p where p.prosrc like '%f.key not in (%''tier'',''summary'',''publicName'')%') then
  raise exception 'migracao_0082_sem_codex_save';
 end if;
end $$;

do $$ declare f record; texto text; begin
 select p.oid into f from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='public' and p.proname='codex_public_title';
 if f.oid is null then raise exception 'migracao_0082_sem_titulo_publico'; end if;
 if pg_get_functiondef(f.oid) not like '%publicName%' then
  texto := replace(pg_get_functiondef(f.oid), 'when ''knownName''=any(c.revealed) and',
    'when nullif(btrim(n.meta#>>''{codex,publicName}''),'''') is not null then left(btrim(n.meta#>>''{codex,publicName}''), 120) when ''knownName''=any(c.revealed) and');
  if texto = pg_get_functiondef(f.oid) then raise exception 'migracao_0082_titulo_nao_reconhecido'; end if;
  execute texto;
 end if;
end $$;
