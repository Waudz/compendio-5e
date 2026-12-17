-- Desfaz a 0096: apaga as funções novas, devolve character_knowledge_get (0085) e character_public_set (0095) e tira as colunas.
-- A chave 'vitalStatus' acrescentada à lista liberada fica (inofensiva).
drop function if exists public.character_vital_get(uuid, uuid);
drop function if exists public.character_names_set(uuid, uuid, text, text);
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
    'name',           case when 'name'  = any (lib) then case when orig #>> '{name,mode}' in ('real', 'custom') then orig -> 'name' else real_ end else oculto end,
    'surname',        case when 'name'  = any (lib) then case when orig #>> '{surname,mode}' in ('real', 'custom') then orig -> 'surname' else real_ end else oculto end,
    'race',           case when 'race'  = any (lib) then case when orig #>> '{race,mode}' in ('real', 'custom') then orig -> 'race' else real_ end else oculto end,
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
alter table private_ficha.ciclo drop column if exists nome_publico;
alter table private_ficha.ciclo drop column if exists raca_publica;
