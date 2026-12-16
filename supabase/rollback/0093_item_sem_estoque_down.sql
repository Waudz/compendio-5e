-- Desfaz a 0093: volta a exigir quantidade de 1 a 1.000.000. Recusa-se a rodar (sem apagar nada) enquanto houver item com quantidade 0 em recipientes ou comércios.
do $$ declare f oid; texto text; atual text;
begin
  if exists (select 1 from public.codex_storages s, jsonb_array_elements(s.items) i where (i->>'quantity') = '0')
     or exists (select 1 from public.codex_npc_inventory n, jsonb_array_elements(n.items) i where (i->>'quantity') = '0') then
    raise exception 'migracao_0093_down_ha_item_sem_estoque';
  end if;
  select p.oid into f from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname = 'public' and p.proname = 'codex_npc_inventory_check';
  atual := pg_get_functiondef(f);
  texto := replace(atual, 'not between 0 and 1000000', 'not between 1 and 1000000');
  if texto <> atual then execute texto; end if;
end $$;
