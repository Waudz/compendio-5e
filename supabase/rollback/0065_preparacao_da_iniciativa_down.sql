-- Execute depois de concluir as preparações e informar iniciativas pendentes.
begin;
do $$
begin
  if exists (select 1 from public.campaign_combats where state ? 'preparando'
    or jsonb_path_exists(state, '$.combatentes[*] ? (!exists(@.iniciativa))')) then
    raise exception 'Existem combates com preparação ou iniciativas pendentes. Preserve esses dados antes do rollback.';
  end if;
end $$;
create or replace function private_combates.valid_campaign_combat_state(s jsonb) returns boolean
language plpgsql immutable security invoker set search_path = '' as $$
declare c jsonb; cond jsonb; ids text[] := '{}'; ident text; pv numeric; maximo numeric;
begin
  if s is null or jsonb_typeof(s) <> 'object' or octet_length(s::text) > 1048576 then return false; end if;
  if jsonb_typeof(s -> 'combatentes') is distinct from 'array' then return false; end if;
  if jsonb_array_length(s -> 'combatentes') > 1000 then return false; end if;
  for c in select value from jsonb_array_elements(s -> 'combatentes') loop
    if jsonb_typeof(c) <> 'object' then return false; end if;
    if jsonb_typeof(c -> 'id') is distinct from 'string' or jsonb_typeof(c -> 'nome') is distinct from 'string' then return false; end if;
    ident := c ->> 'id';
    if char_length(btrim(ident)) = 0 or char_length(ident) > 128 or ident = any(ids) then return false; end if;
    ids := array_append(ids, ident);
    if char_length(btrim(c ->> 'nome')) = 0 or char_length(c ->> 'nome') > 200 then return false; end if;
    if jsonb_typeof(c -> 'lado') is distinct from 'string' or (c ->> 'lado') not in ('aliado','inimigo','neutro') then return false; end if;
    if jsonb_typeof(c -> 'iniciativa') is distinct from 'number' then return false; end if;
    if abs((c ->> 'iniciativa')::numeric) > 9007199254740991 then return false; end if;
    if c ? 'pvMax' then
      if jsonb_typeof(c -> 'pvMax') is distinct from 'number' then return false; end if;
      maximo := (c ->> 'pvMax')::numeric;
      if maximo < 1 or maximo > 9007199254740991 or trunc(maximo) <> maximo then return false; end if;
    end if;
    if c ? 'pv' then
      if not (c ? 'pvMax') or jsonb_typeof(c -> 'pv') is distinct from 'number' then return false; end if;
      pv := (c ->> 'pv')::numeric;
      if pv < 0 or pv > maximo or trunc(pv) <> pv then return false; end if;
    end if;
    if c ? 'condicoes' then   -- condições: lista de textos curtos (a lista de cada sistema fica na interface)
      if jsonb_typeof(c -> 'condicoes') is distinct from 'array' or jsonb_array_length(c -> 'condicoes') > 16 then return false; end if;
      for cond in select value from jsonb_array_elements(c -> 'condicoes') loop
        if jsonb_typeof(cond) is distinct from 'string' or char_length(btrim(cond #>> '{}')) = 0 or char_length(cond #>> '{}') > 40 then return false; end if;
      end loop;
    end if;
    if c ? 'ref' then   -- referência a monstro do catálogo ou personagem da campanha
      if jsonb_typeof(c -> 'ref') <> 'object' or (c -> 'ref' ->> 'tipo') is null or (c -> 'ref' ->> 'tipo') not in ('monstro', 'personagem', 'npc')
         or jsonb_typeof(c -> 'ref' -> 'id') is distinct from 'string' or char_length(btrim(c -> 'ref' ->> 'id')) = 0 or char_length(c -> 'ref' ->> 'id') > 128 then return false; end if;
    end if;
  end loop;
  if cardinality(ids) = 0 then return s -> 'turno' = 'null'::jsonb; end if;
  return coalesce(jsonb_typeof(s -> 'turno') = 'string' and (s ->> 'turno') = any(ids), false);
end $$;
commit;
