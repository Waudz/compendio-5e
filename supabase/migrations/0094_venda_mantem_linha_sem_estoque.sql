-- 0094 (aplicada em produção em 17/12/2026; não reaplicar): quando uma venda ou entrega esvazia um item de um COMÉRCIO (depósito do tipo estoque), a linha fica com quantidade 0 ("Sem estoque") em vez de sumir.
-- Só troca o texto da função `codex_trade` (sem mudar assinatura, tabelas nem dados). Inventários de personagens, NPCs e recipientes continuam apagando a linha como antes. Depende da 0093. Idempotente. Rollback em rollback/0094_venda_mantem_linha_sem_estoque_down.sql.
do $$ declare f oid; texto text; atual text;
begin
  select p.oid into f from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname = 'public' and p.proname = 'codex_trade';
  if f is null then raise exception 'migracao_0094_sem_funcao'; end if;
  atual := pg_get_functiondef(f);
  if atual like '%tem=p_quantity and not exists%' then return; end if;
  texto := replace(atual, 'tem=p_quantity)',
    'tem=p_quantity and not exists(select 1 from public.codex_storages d0 where d0.id=p_from and d0.campaign_id=p_campaign and d0.kind=''estoque''))');
  if texto = atual then raise exception 'migracao_0094_texto_nao_reconhecido'; end if;
  execute texto;
end $$;
