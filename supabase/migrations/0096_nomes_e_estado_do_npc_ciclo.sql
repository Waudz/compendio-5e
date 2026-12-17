-- 0096: o mestre decide o Nome público e a Raça pública do personagem que virou NPC (como a Sofia) e registra o Estado vital que os jogadores veem.
-- APLICADA em produção em 17/12/2026. Em linguagem simples:
--  1. duas colunas novas em private_ficha.ciclo (`nome_publico`, `raca_publica`, vazias): o texto que os jogadores veem no lugar do nome/raça reais;
--     vazio = continua como antes. A função `character_public_set` passa a usá-las quando "Nome" ou "Raça" estão liberados;
--  2. `character_names_set(campanha, personagem, nome, raca)`: só o mestre, só personagem em estado NPC; grava as duas colunas;
--  3. `character_knowledge_get` passa a devolver também esses dois textos (mesma leitura de antes, com 2 campos a mais);
--  4. `character_vital_get(campanha, personagem)`: devolve o estado vital (vivo/morto/desconhecido) do personagem-NPC ao jogador só se o mestre o liberou
--     (chave 'vitalStatus' na lista liberada) e o personagem está visível; o mestre sempre recebe. O estado em si já é gravado pela função existente
--     `character_life_set` (sem mudança). Para a Sofia e demais personagens-NPC que já existem, a chave 'vitalStatus' é acrescentada à lista liberada,
--     para o "Estado: Vivo" que os jogadores já veem continuar aparecendo (o mestre pode desmarcar). Só acrescenta; nada é apagado.
-- Sem begin/commit e sem delete. Pode ser repetida sem efeito. Rollback: supabase/rollback/0096_nomes_e_estado_do_npc_ciclo_down.sql.

alter table private_ficha.ciclo add column if not exists nome_publico text;
alter table private_ficha.ciclo add column if not exists raca_publica text;

create or replace function public.character_public_set(p_campaign uuid, p_id uuid, p_liberado text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare c private_ficha.ciclo; n public.notes; st jsonb; his jsonb; orig jsonb; lib text[]; oculto constant jsonb := '{"mode":"hidden"}'::jsonb; real_ constant jsonb := '{"mode":"real"}'::jsonb;
begin
  if (select auth.uid()) is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  lib := coalesce(p_liberado, '{}');
  if cardinality(lib) > 8 or exists (select 1 from unnest(lib) k where k not in ('name', 'race', 'class', 'birthplace', 'residence', 'description', 'occupation')) then raise exception 'valor_invalido' using errcode = '22023'; end if;
  select * into c from private_ficha.ciclo x where x.character_id = p_id and x.campaign_id = p_campaign and x.state = 'npc' for update;
  if c.character_id is null then raise exception 'personagem_nao_e_npc' using errcode = '22023'; end if;
  select * into n from public.notes x where x.id = p_id and x.campaign_id = p_campaign and x.deleted_at is null for update;
  if n.id is null or jsonb_typeof(n.meta #> '{identidadePublica,settings}') is distinct from 'object' then raise exception 'personagem_indisponivel' using errcode = 'P0002'; end if;
  st := n.meta #> '{identidadePublica,settings}';
  if c.identidade_original is null then
    update private_ficha.ciclo x set identidade_original = st where x.character_id = p_id;
    orig := st;
  else orig := c.identidade_original; end if;
  select s.draft -> 'story' into his from public.character_sheets s where s.character_id = p_id and s.campaign_id = p_campaign;
  his := coalesce(his, '{}'::jsonb);
  -- cada campo: fora da lista = oculto; dentro = o modo do dono (real ou personalizado); se o dono o tinha oculto, 'real'
  st := st || jsonb_build_object(
    'name',           case when 'name'  = any (lib) then case when c.nome_publico is not null then jsonb_build_object('mode', 'custom', 'customValue', c.nome_publico) when orig #>> '{name,mode}' in ('real', 'custom') then orig -> 'name' else real_ end else oculto end,
    'surname',        case when 'name'  = any (lib) then case when orig #>> '{surname,mode}' in ('real', 'custom') then orig -> 'surname' else real_ end else oculto end,
    'race',           case when 'race'  = any (lib) then case when c.raca_publica is not null then jsonb_build_object('mode', 'custom', 'customValue', c.raca_publica) when orig #>> '{race,mode}' in ('real', 'custom') then orig -> 'race' else real_ end else oculto end,
    'characterClass', case when 'class' = any (lib) then case when orig #>> '{characterClass,mode}' in ('real', 'custom') then orig -> 'characterClass' else real_ end else oculto end,
    'level',          case when 'class' = any (lib) then case when orig #>> '{level,mode}' in ('real', 'custom') then orig -> 'level' else real_ end else oculto end,
    'description', case when 'description' = any (lib) then coalesce(nullif(btrim(orig ->> 'description'), ''), coalesce(his ->> 'descricao', '')) else '' end,
    'visibility', jsonb_build_object('description', 'description' = any (lib), 'occupation', 'occupation' = any (lib), 'birthplace', 'birthplace' = any (lib), 'residence', 'residence' = any (lib)));
  -- o gatilho da ficha remonta o cartão público (e o título) a partir destas escolhas
  update public.notes set meta = n.meta || jsonb_build_object('identidadePublica', jsonb_build_object('settings', st, 'card', coalesce(n.meta #> '{identidadePublica,card}', '{}'::jsonb)))
   where id = p_id;
end $$;
revoke all on function public.character_public_set(uuid, uuid, text[]) from public, anon;
grant execute on function public.character_public_set(uuid, uuid, text[]) to authenticated;

create or replace function public.character_knowledge_get(p_campaign uuid, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c private_ficha.ciclo;
begin
  if (select auth.uid()) is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  select * into c from private_ficha.ciclo x where x.character_id = p_id and x.campaign_id = p_campaign and x.state = 'npc';
  if c.character_id is null then raise exception 'personagem_nao_e_npc' using errcode = '22023'; end if;
  return jsonb_build_object('nivel', c.nivel, 'liberado', to_jsonb(c.liberado), 'visivel', c.visivel, 'nomePublico', c.nome_publico, 'racaPublica', c.raca_publica);
end $$;
revoke all on function public.character_knowledge_get(uuid, uuid) from public, anon;
grant execute on function public.character_knowledge_get(uuid, uuid) to authenticated;

create or replace function public.character_names_set(p_campaign uuid, p_id uuid, p_nome text, p_raca text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  if char_length(coalesce(p_nome, '')) > 120 or char_length(coalesce(p_raca, '')) > 120 then raise exception 'valor_invalido' using errcode = '22023'; end if;
  update private_ficha.ciclo c set nome_publico = nullif(btrim(coalesce(p_nome, '')), ''), raca_publica = nullif(btrim(coalesce(p_raca, '')), ''), updated_at = now()
   where c.character_id = p_id and c.campaign_id = p_campaign and c.state = 'npc';
  if not found then raise exception 'personagem_nao_e_npc' using errcode = '22023'; end if;
end $$;
revoke all on function public.character_names_set(uuid, uuid, text, text) from public, anon;
grant execute on function public.character_names_set(uuid, uuid, text, text) to authenticated;

create or replace function public.character_vital_get(p_campaign uuid, p_id uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare c private_ficha.ciclo; v text;
begin
  if (select auth.uid()) is null or not public.is_member(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  select * into c from private_ficha.ciclo x where x.character_id = p_id and x.campaign_id = p_campaign and x.state = 'npc';
  if c.character_id is null then return null; end if;
  if not (public.is_master(p_campaign) or (c.visivel and 'vitalStatus' = any (c.liberado))) then return null; end if;
  select l.estado into v from public.character_life l where l.note_id = p_id;
  return coalesce(v, 'vivo');
end $$;
revoke all on function public.character_vital_get(uuid, uuid) from public, anon;
grant execute on function public.character_vital_get(uuid, uuid) to authenticated;

update private_ficha.ciclo c set liberado = array_append(c.liberado, 'vitalStatus') where c.state = 'npc' and not ('vitalStatus' = any (c.liberado));
