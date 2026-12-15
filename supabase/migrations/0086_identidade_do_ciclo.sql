-- 0086: o mestre escolhe o que os jogadores veem da identidade de um personagem que virou NPC pelo ciclo de vida (private_ficha.ciclo, state 'npc'), como a Sofia.
-- Hoje o cartão público (notes.meta.identidadePublica) é remontado pelo servidor a partir das ESCOLHAS (settings) e da ficha, e só o dono as altera.
-- Esta migração dá ao MESTRE uma função que só RESTRINGE ou devolve ao que o dono já tinha escolhido:
--  1. coluna private_ficha.ciclo.identidade_original (jsonb, nula): guarda as escolhas do dono na primeira vez que o mestre usa a função, para poder devolver
--     um campo ao modo original (inclusive um valor personalizado);
--  2. public.character_public_set(campanha, personagem, liberado text[]): só o mestre atual, só personagem com situação 'npc'. 'liberado' aceita
--     'name' (nome e alcunha), 'race' e 'class' (classe e nível). O que NÃO estiver na lista fica oculto; o que estiver volta ao modo escolhido pelo dono
--     (ou 'real', se o dono o tinha oculto). Descrição, função, naturalidade e residência ficam sempre ocultas.
--     O retrato segue como está (a identidade pública não tem escolha de retrato).
--  Nada muda ao aplicar: a função só age quando o mestre salva a janela de conhecimento. Lista vazia = nada público além do retrato.
-- Pode ser repetida sem efeito. Rollback: supabase/rollback/0086_identidade_do_ciclo_down.sql.

alter table private_ficha.ciclo add column if not exists identidade_original jsonb;

create or replace function public.character_public_set(p_campaign uuid, p_id uuid, p_liberado text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare c private_ficha.ciclo; n public.notes; st jsonb; orig jsonb; lib text[]; oculto constant jsonb := '{"mode":"hidden"}'::jsonb; real_ constant jsonb := '{"mode":"real"}'::jsonb;
begin
  if (select auth.uid()) is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  lib := coalesce(p_liberado, '{}');
  if cardinality(lib) > 3 or exists (select 1 from unnest(lib) k where k not in ('name', 'race', 'class')) then raise exception 'valor_invalido' using errcode = '22023'; end if;
  select * into c from private_ficha.ciclo x where x.character_id = p_id and x.campaign_id = p_campaign and x.state = 'npc' for update;
  if c.character_id is null then raise exception 'personagem_nao_e_npc' using errcode = '22023'; end if;
  select * into n from public.notes x where x.id = p_id and x.campaign_id = p_campaign and x.deleted_at is null for update;
  if n.id is null or jsonb_typeof(n.meta #> '{identidadePublica,settings}') is distinct from 'object' then raise exception 'personagem_indisponivel' using errcode = 'P0002'; end if;
  st := n.meta #> '{identidadePublica,settings}';
  if c.identidade_original is null then
    update private_ficha.ciclo x set identidade_original = st where x.character_id = p_id;
    orig := st;
  else orig := c.identidade_original; end if;
  -- cada campo: fora da lista = oculto; dentro = o modo do dono (real ou personalizado); se o dono o tinha oculto, 'real'
  st := st || jsonb_build_object(
    'name',           case when 'name'  = any (lib) then case when orig #>> '{name,mode}' in ('real', 'custom') then orig -> 'name' else real_ end else oculto end,
    'surname',        case when 'name'  = any (lib) then case when orig #>> '{surname,mode}' in ('real', 'custom') then orig -> 'surname' else real_ end else oculto end,
    'race',           case when 'race'  = any (lib) then case when orig #>> '{race,mode}' in ('real', 'custom') then orig -> 'race' else real_ end else oculto end,
    'characterClass', case when 'class' = any (lib) then case when orig #>> '{characterClass,mode}' in ('real', 'custom') then orig -> 'characterClass' else real_ end else oculto end,
    'level',          case when 'class' = any (lib) then case when orig #>> '{level,mode}' in ('real', 'custom') then orig -> 'level' else real_ end else oculto end,
    'description', '',
    'visibility', jsonb_build_object('description', false, 'occupation', false, 'birthplace', false, 'residence', false));
  -- o gatilho da ficha remonta o cartão público (e o título) a partir destas escolhas
  update public.notes set meta = n.meta || jsonb_build_object('identidadePublica', jsonb_build_object('settings', st, 'card', coalesce(n.meta #> '{identidadePublica,card}', '{}'::jsonb)))
   where id = p_id;
end $$;
revoke all on function public.character_public_set(uuid, uuid, text[]) from public, anon;
grant execute on function public.character_public_set(uuid, uuid, text[]) to authenticated;
