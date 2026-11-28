-- Reversão da 0025. Recusa enquanto houver itens ou moedas em inventários de NPC: nada é apagado em silêncio.
begin;
do $$ begin
 if exists(select 1 from public.codex_npc_inventory where items<>'[]'::jsonb or exists(select 1 from jsonb_each_text(coins) c where c.value<>'0')) then
  raise exception 'reversao_0025_recusada: ha itens ou moedas de NPC; exporte ou esvazie antes';
 end if;
end $$;
drop function public.codex_npc_sheet_replace(uuid,uuid,int,jsonb,uuid,int,text);
drop function public.codex_npc_loot_collect(uuid,uuid,text,text,int,uuid,text,bigint,text);
drop function public.codex_npc_inventory_take(uuid,uuid,text,text,int,uuid,uuid);
drop function public.codex_npc_inventory_remove(uuid,public.codex_npc_inventory,text,text,int);
drop function public.codex_npc_inventory_done(uuid,uuid);
drop function public.codex_npc_coins(jsonb,jsonb);
drop function public.codex_npc_merge_items(jsonb,jsonb);
drop function public.codex_npc_inventory_save(uuid,uuid,int,jsonb,jsonb);
drop function public.codex_npc_inventory_result(uuid);
drop function public.codex_npc_inventory_row(uuid,uuid);
drop function public.codex_npc_inventory_check(jsonb,jsonb);
drop function public.codex_npc_inventory_capability();
drop table public.codex_npc_inventory;
commit;
