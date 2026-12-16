-- 0092: a marca de companheiro de um NPC chega ao jogador. PROPOSTA, NÃO APLICADA.
-- Hoje o jogador só recebe os campos que o mestre liberou, e a marca `companion` ('sim') não está entre eles; por isso o NPC companheiro
-- não aparece no Grupo da Início do jogador (a Sofia aparece porque a dela vem do ciclo de vida da ficha).
-- Esta migração só troca o texto da função de leitura `codex_project`: para NPCs, o campo `companion` (e nenhum outro) passa a ser entregue
-- quando o registro já é visível ao jogador. O resto do cartão do NPC continua dependendo do que o mestre liberou.
-- Nada é gravado nem reescrito. Pode ser repetida sem efeito. Rollback: supabase/rollback/0092_companheiro_visivel_ao_jogador_down.sql.
begin;

do $$ declare f record; texto text; antes text; feitas integer := 0; begin
 for f in select p.oid from pg_proc p join pg_namespace s on s.oid=p.pronamespace
   where s.nspname='public' and p.proname='codex_project' and pg_get_functiondef(p.oid) not like '%f.key=''companion''%' loop
  antes := pg_get_functiondef(f.oid);
  texto := replace(antes, 'f where f.key=any(c.revealed))', 'f where f.key=any(c.revealed) or (f.key=''companion'' and c.category=''npc'' and f.value=to_jsonb(''sim''::text)))');
  if texto = antes then raise exception 'migracao_0092_texto_nao_reconhecido'; end if;
  execute texto; feitas := feitas + 1;
 end loop;
 if feitas = 0 and not exists (select 1 from pg_proc p where p.proname='codex_project' and p.prosrc like '%f.key=''companion''%') then
  raise exception 'migracao_0092_sem_codex_project';
 end if;
end $$;

commit;
