-- 0077: marca de companheiro do grupo em NPCs. `codex_save` passa a aceitar a chave 'companion' em `fields`
-- (valor 'sim' = companheiro; vazio = não). A lista de chaves é trocada no texto da função que já está no banco
-- (mesmo método da 0030), então as chaves acrescentadas por migrações anteriores, como 'nameDisplay', continuam valendo.
-- Compatível: sem mudar assinatura, tabelas nem dados; registros antigos não são tocados. Pode ser repetida sem efeito.

do $$ declare f record; texto text; feitas integer := 0; begin
 for f in select p.oid from pg_proc p join pg_namespace s on s.oid=p.pronamespace
   where s.nspname in ('public','private','private_ficha') and p.prosrc like '%f.key not in (%''recipient'',''creator'')%'
     and p.prosrc not like '%''companion''%' loop
  texto := replace(pg_get_functiondef(f.oid), '''recipient'',''creator'')', '''recipient'',''creator'',''companion'')');
  execute texto; feitas := feitas + 1;
 end loop;
 if feitas = 0 and not exists (select 1 from pg_proc p where p.prosrc like '%f.key not in (%''recipient'',''creator'',''companion'')%') then
  raise exception 'migracao_0077_sem_codex_save';
 end if;
end $$;
