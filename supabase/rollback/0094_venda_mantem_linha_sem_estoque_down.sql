-- Desfaz a 0094: a venda que zera o estoque volta a apagar a linha do item. Não apaga dados.
do $$ declare f oid; texto text; atual text;
begin
  select p.oid into f from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname = 'public' and p.proname = 'codex_trade';
  atual := pg_get_functiondef(f);
  texto := replace(atual, 'tem=p_quantity and not exists(select 1 from public.codex_storages d0 where d0.id=p_from and d0.campaign_id=p_campaign and d0.kind=''estoque''))', 'tem=p_quantity)');
  if texto <> atual then execute texto; end if;
end $$;
