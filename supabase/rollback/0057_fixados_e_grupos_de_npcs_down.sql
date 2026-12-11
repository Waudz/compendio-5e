-- Desfaz a 0057. Recusa se já houver fixados ou grupos gravados (nada é apagado por engano): arquive ou apague os dados antes, de propósito.
begin;
do $$ begin
  if exists (select 1 from public.codex_user_pins) or exists (select 1 from public.codex_npc_groups) then
    raise exception 'ha_dados_de_fixados_ou_grupos: exporte e limpe as tabelas antes de reverter';
  end if;
end $$;
drop function public.codex_npc_group_members_set(uuid, uuid, uuid[]);
drop function public.codex_npc_group_order(uuid, uuid[]);
drop function public.codex_npc_group_delete(uuid, uuid);
drop function public.codex_npc_group_save(uuid, uuid, text, text);
drop function public.codex_npc_groups_list(uuid);
drop function public.codex_npc_groups_capability();
drop table public.codex_npc_group_members;
drop table public.codex_npc_groups;
drop function public.codex_pins_save(uuid, text, text[]);
drop function public.codex_pins_list(uuid);
drop function public.codex_pins_capability();
drop table public.codex_user_pins;
commit;
