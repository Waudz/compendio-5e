-- 0093: item com quantidade 0 (comércio guarda o que o comerciante costuma vender, mesmo sem estoque agora). Aplicada em produção em 16/12/2026; não reaplicar.
-- Só relaxa a validação dos itens de inventário/recipiente/comércio: a quantidade passa a aceitar de 0 a 1.000.000 (antes, de 1 a 1.000.000).
-- Troca o texto da função existente `codex_npc_inventory_check`; sem mudança de assinatura, tabelas ou dados. Idempotente. Rollback em rollback/0093_item_sem_estoque_down.sql.
do $$ declare f oid; texto text; atual text;
begin
  select p.oid into f from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname = 'public' and p.proname = 'codex_npc_inventory_check';
  if f is null then raise exception 'migracao_0093_sem_validacao'; end if;
  atual := pg_get_functiondef(f);
  if atual like '%not between 0 and 1000000%' then return; end if;
  texto := replace(atual, 'not between 1 and 1000000', 'not between 0 and 1000000');
  if texto = atual then raise exception 'migracao_0093_texto_nao_reconhecido'; end if;
  execute texto;
end $$;
