-- 0085: conhecimento (nível e informações liberadas) de personagem que virou NPC pelo ciclo de vida (private_ficha.ciclo, state 'npc'), como a Sofia.
-- ETAPA 1: só o MESTRE lê e grava. Nada chega ao jogador por esta migração (a etapa 2 decide, depois, o que o jogador recebe).
--  1. colunas novas em private_ficha.ciclo: `nivel` (texto, nulo) e `liberado` (text[], padrão vazio). Nenhum registro existente muda de valor
--     visível: tudo nasce vazio, e a marca `visivel` (olho, 0079) não é tocada aqui;
--  2. public.character_knowledge_get(campanha, personagem): só o mestre atual; devolve {nivel, liberado, visivel};
--  3. public.character_knowledge_set(campanha, personagem, nivel, liberado, visivel): só o mestre atual, só personagem com situação 'npc';
--     valida nível e chaves; grava as três coisas juntas (o olho passa a acompanhar o "visível" escolhido na janela).
-- Pode ser repetida sem efeito. Rollback: supabase/rollback/0085_conhecimento_do_ciclo_down.sql.

alter table private_ficha.ciclo add column if not exists nivel text;
alter table private_ficha.ciclo add column if not exists liberado text[] not null default '{}';

create or replace function public.character_knowledge_get(p_campaign uuid, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c private_ficha.ciclo;
begin
  if (select auth.uid()) is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  select * into c from private_ficha.ciclo x where x.character_id = p_id and x.campaign_id = p_campaign and x.state = 'npc';
  if c.character_id is null then raise exception 'personagem_nao_e_npc' using errcode = '22023'; end if;
  return jsonb_build_object('nivel', c.nivel, 'liberado', to_jsonb(c.liberado), 'visivel', c.visivel);
end $$;
revoke all on function public.character_knowledge_get(uuid, uuid) from public, anon;
grant execute on function public.character_knowledge_get(uuid, uuid) to authenticated;

create or replace function public.character_knowledge_set(p_campaign uuid, p_id uuid, p_nivel text, p_liberado text[], p_visivel boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  if p_visivel is null or (p_nivel is not null and p_nivel not in ('desconhecido','relatado','reconhecido','conhecido','aprofundado')) then raise exception 'valor_invalido' using errcode = '22023'; end if;
  if cardinality(coalesce(p_liberado, '{}')) > 60 or exists (select 1 from unnest(coalesce(p_liberado, '{}')) k where k !~ '^[A-Za-z0-9:_-]{1,40}$') then raise exception 'valor_invalido' using errcode = '22023'; end if;
  update private_ficha.ciclo c set nivel = p_nivel, liberado = array(select distinct k from unnest(coalesce(p_liberado, '{}')) k order by k), visivel = p_visivel, updated_at = now()
   where c.character_id = p_id and c.campaign_id = p_campaign and c.state = 'npc';
  if not found then raise exception 'personagem_nao_e_npc' using errcode = '22023'; end if;
end $$;
revoke all on function public.character_knowledge_set(uuid, uuid, text, text[], boolean) from public, anon;
grant execute on function public.character_knowledge_set(uuid, uuid, text, text[], boolean) to authenticated;
