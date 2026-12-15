-- 0078: personagem que virou NPC pelo ciclo de vida (private_ficha.ciclo, state 'npc') pode ser marcado como companheiro do grupo.
-- A ficha, o dono e o tipo do registro NÃO mudam. Só acrescenta:
--  1. a coluna private_ficha.ciclo.companheiro (boolean, padrão false: nenhum registro existente muda);
--  2. public.character_companion_set(campanha, personagem, valor): só o mestre atual, só para personagem com situação 'npc';
--  3. character_states passa a devolver 'companion': true para quem é NPC e companheiro (troca no texto da função existente).
-- O marcador só vale enquanto a situação é 'npc'. Pode ser repetida sem efeito. Rollback: supabase/rollback/0078_npc_companheiro_do_ciclo_down.sql.

alter table private_ficha.ciclo add column if not exists companheiro boolean not null default false;

create or replace function public.character_companion_set(p_campaign uuid, p_id uuid, p_value boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  if p_value is null then raise exception 'valor_invalido' using errcode = '22023'; end if;
  update private_ficha.ciclo c set companheiro = p_value, updated_at = now()
   where c.character_id = p_id and c.campaign_id = p_campaign and c.state = 'npc';
  if not found then raise exception 'personagem_nao_e_npc' using errcode = '22023'; end if;
end $$;
revoke all on function public.character_companion_set(uuid, uuid, boolean) from public, anon;
grant execute on function public.character_companion_set(uuid, uuid, boolean) to authenticated;

do $$ declare f record; feitas integer := 0; begin
 for f in select p.oid from pg_proc p join pg_namespace s on s.oid=p.pronamespace
   where s.nspname = 'public' and p.proname = 'character_states' and p.prosrc not like '%''companion''%' loop
  execute replace(pg_get_functiondef(f.oid), '''ownerLeft'', case when master and f.sem_jogador then true end)',
    '''ownerLeft'', case when master and f.sem_jogador then true end, ''companion'', case when c.state = ''npc'' and c.companheiro then true end)');
  feitas := feitas + 1;
 end loop;
 if feitas = 0 and not exists (select 1 from pg_proc p where p.proname = 'character_states' and p.prosrc like '%''companion''%') then
  raise exception 'migracao_0078_sem_character_states';
 end if;
end $$;
