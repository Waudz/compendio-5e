-- Reversão da 0031. Recusa se alguém já usou a visibilidade por campo (o formato de antes não a aceita).
begin;
do $$ begin
 if exists (select 1 from public.notes where meta #> '{identidadePublica,settings,visibility}' is not null) then
  raise exception 'rollback_0031_com_visibilidade_gravada';
 end if;
end $$;

create or replace function private.identidade_meta_valida(m jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  k text; f text; v jsonb; x jsonb; ident jsonb; card jsonb; st jsonb;
  campos constant text[] := array['imageUrl', 'title', 'name', 'surname', 'race', 'characterClass', 'description'];
  partes constant text[] := array['name', 'surname', 'race', 'characterClass'];
  retrato constant text := '^(https://[^[:space:]]+|storage:[0-9a-f-]{36}/[0-9a-f-]{36}(#enq=[0-9.,]{5,26})?)$';
begin
  if m is null or jsonb_typeof(m) <> 'object' then return false; end if;
  if (m -> 'guiado') is distinct from 'true'::jsonb then return false; end if;
  for k in select jsonb_object_keys(m) loop if k not in ('guiado', 'identidadePublica') then return false; end if; end loop;
  ident := m -> 'identidadePublica';
  if ident is null then return true; end if;
  if jsonb_typeof(ident) <> 'object' then return false; end if;
  for k in select jsonb_object_keys(ident) loop if k not in ('settings', 'card') then return false; end if; end loop;
  card := ident -> 'card'; st := ident -> 'settings';
  if jsonb_typeof(card) is distinct from 'object' or jsonb_typeof(st) is distinct from 'object' then return false; end if;
  -- preferência de exibição do nome (0030): opcional, derivada da ficha pelo servidor
  if card ? 'display' then
    if jsonb_typeof(card -> 'display') <> 'string' or (card ->> 'display') not in ('alias', 'both') then return false; end if;
    card := card - 'display';
  end if;
  for k in select jsonb_object_keys(card) loop if k <> all (campos) and k <> 'level' then return false; end if; end loop;
  for k in select jsonb_object_keys(st) loop if k <> all (campos) and k <> 'level' then return false; end if; end loop;
  v := card -> 'level';
  if v is not null and (jsonb_typeof(v) not in ('string', 'null') or (jsonb_typeof(v) = 'string' and length(v #>> '{}') > 120)) then return false; end if;
  foreach f in array campos loop
    v := card -> f;
    if v is null or jsonb_typeof(v) not in ('string', 'null') then return false; end if;
    if jsonb_typeof(v) = 'string' and length(v #>> '{}') > (case f when 'description' then 4000 when 'imageUrl' then 2000 else 120 end) then return false; end if;
  end loop;
  foreach f in array campos || array['level'] loop
    v := st -> f;
    if v is null then if f = 'level' then continue; end if; return false; end if;
    if f = any (partes) or f = 'level' then
      if jsonb_typeof(v) <> 'object' then return false; end if;
      for k in select jsonb_object_keys(v) loop if k not in ('mode', 'customValue') then return false; end if; end loop;
      if jsonb_typeof(v -> 'mode') is distinct from 'string' or (v ->> 'mode') not in ('real', 'custom', 'hidden') then return false; end if;
      x := v -> 'customValue';
      if x is not null and (jsonb_typeof(x) <> 'string' or length(x #>> '{}') > 120) then return false; end if;
    elsif f = 'imageUrl' then
      if jsonb_typeof(v) not in ('string', 'null') then return false; end if;
    else
      if jsonb_typeof(v) <> 'string' or length(v #>> '{}') > (case f when 'description' then 4000 else 120 end) then return false; end if;
    end if;
  end loop;
  foreach x in array array[card -> 'imageUrl', st -> 'imageUrl'] loop
    if jsonb_typeof(x) = 'string' and ((x #>> '{}') !~ retrato or length(x #>> '{}') > 2000) then return false; end if;
  end loop;
  return true;
end $$;

create or replace function private_ficha.projetar(meta jsonb, ficha jsonb, campanha uuid) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare
  real_ constant jsonb := '{"mode":"real"}'::jsonb;
  antigo jsonb := coalesce(meta #> '{identidadePublica,card}', '{}'::jsonb);
  st jsonb := coalesce(meta #> '{identidadePublica,settings}', jsonb_build_object('imageUrl', null, 'title', '', 'name', real_, 'surname', real_, 'race', real_, 'characterClass', real_, 'description', ''));
  raca text; classe text;
begin
  st := st || jsonb_build_object('level', coalesce(st -> 'level', real_));
  -- os nomes em português de raça e classe vêm da ficha (`publicLabels`); sem eles, mantém o que já estava publicado
  raca := private_ficha.campo(st -> 'race', coalesce(ficha #>> '{publicLabels,race}', antigo ->> 'race'));
  classe := private_ficha.campo(st -> 'characterClass', coalesce(ficha #>> '{publicLabels,characterClass}', antigo ->> 'characterClass'));
  return jsonb_build_object('settings', jsonb_build_object(
      'imageUrl', null, 'title', '', 'name', private_ficha.escolha(st -> 'name'), 'surname', private_ficha.escolha(st -> 'surname'),
      'race', private_ficha.escolha(st -> 'race'), 'characterClass', private_ficha.escolha(st -> 'characterClass'),
      'level', private_ficha.escolha(st -> 'level'), 'description', coalesce(st ->> 'description', '')),
    'card', jsonb_build_object(
    'imageUrl', private_ficha.retrato(ficha ->> 'portrait', campanha),
    'title', coalesce(private_ficha.campo(st -> 'surname', ficha ->> 'nickname'), ''),
    'name', private_ficha.campo(st -> 'name', ficha ->> 'name'),
    'surname', null, 'race', raca, 'characterClass', classe,
    'level', private_ficha.campo(st -> 'level', ficha ->> 'level'),
    'description', coalesce(st ->> 'description', ''))
    || case when ficha ->> 'nameDisplay' in ('alias', 'both') then jsonb_build_object('display', ficha ->> 'nameDisplay') else '{}'::jsonb end);
end $$;

drop function public.publicar_pv_maximo(uuid, integer);
drop function public.usar_consumivel_em(uuid, text, integer, uuid, uuid);

create or replace function public.usar_consumivel(p_character_id uuid, p_instancia text, p_cura integer, p_maximo integer, p_operacao uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.character_sheets; d jsonb; item jsonb; qtd integer; pv integer; novo_pv integer; def jsonb; formula text[];
begin
  if p_operacao is null or p_instancia is null or coalesce(p_cura, 0) < 0 or coalesce(p_cura, 0) > 1000000 or (coalesce(p_cura, 0) > 0 and (p_maximo is null or p_maximo < 1)) then
    raise exception 'operacao_invalida' using errcode = '23514';
  end if;
  s := private_ficha.travar(p_character_id);
  if p_operacao::text = any (s.operacoes) then return private_ficha.resultado_item(s); end if;
  d := s.draft; item := private_ficha.item_de(d, p_instancia);
  if item is null then raise exception 'item_inexistente' using errcode = 'P0002'; end if;
  -- Definição da campanha (criação ou substituição) manda; sem fórmula nem categoria de consumo, valem as regras do catálogo.
  -- Item não identificado não tem definição nem entra na lista: o mestre precisa identificá-lo antes do uso.
  select x.data -> 'definition' into def from public.campaign_definitions x where x.campaign_id = s.campaign_id and x.kind = 'item' and x.definition_id = item ->> 'itemId';
  formula := regexp_match(def ->> 'cura', '^([0-9]{1,3})d([0-9]{1,3})([+]([0-9]{1,4}))?$');
  if formula is not null then
    if p_cura is null or p_cura not between formula[1]::integer + coalesce(formula[4], '0')::integer and formula[1]::integer * formula[2]::integer + coalesce(formula[4], '0')::integer then raise exception 'operacao_invalida' using errcode = '23514'; end if;
  elsif coalesce(def ->> 'categoria', '') in ('pocao', 'pergaminho') then
    if p_cura is distinct from 0 then raise exception 'operacao_invalida' using errcode = '23514'; end if;
  else
  case item ->> 'itemId'
    when 'potion-of-healing-common' then if p_cura is null or p_cura not between 4 and 10 then raise exception 'operacao_invalida' using errcode = '23514'; end if;
    when 'potion-of-healing-greater' then if p_cura is null or p_cura not between 8 and 20 then raise exception 'operacao_invalida' using errcode = '23514'; end if;
    when 'potion-of-healing-superior' then if p_cura is null or p_cura not between 16 and 40 then raise exception 'operacao_invalida' using errcode = '23514'; end if;
    when 'potion-of-healing-supreme' then if p_cura is null or p_cura not between 30 and 60 then raise exception 'operacao_invalida' using errcode = '23514'; end if;
    else
      if (item ->> 'itemId') is null or (item ->> 'itemId') not in ('acid-vial', 'alchemists-fire-flask', 'antitoxin-vial', 'block-of-incense', 'candle', 'chalk-1-piece', 'holy-water-flask', 'oil-flask', 'oil-of-etherealness', 'oil-of-sharpness', 'oil-of-slipperiness', 'paper-one-sheet', 'parchment-one-sheet', 'perfume-vial', 'philter-of-love', 'poison-basic-vial', 'potion-of-animal-friendship', 'potion-of-clairvoyance', 'potion-of-climbing', 'potion-of-diminution', 'potion-of-flying', 'potion-of-gaseous-form', 'potion-of-giant-strength-cloud', 'potion-of-giant-strength-fire', 'potion-of-giant-strength-frost', 'potion-of-giant-strength-hill', 'potion-of-giant-strength-stone', 'potion-of-giant-strength-storm', 'potion-of-growth', 'potion-of-heroism', 'potion-of-invisibility', 'potion-of-mind-reading', 'potion-of-poison', 'potion-of-resistance-acid', 'potion-of-resistance-cold', 'potion-of-resistance-fire', 'potion-of-resistance-force', 'potion-of-resistance-lightning', 'potion-of-resistance-necrotic', 'potion-of-resistance-poison', 'potion-of-resistance-psychic', 'potion-of-resistance-radiant', 'potion-of-resistance-thunder', 'potion-of-speed', 'potion-of-water-breathing', 'rations-1-day', 'sealing-wax', 'soap', 'spell-scroll-1st', 'spell-scroll-2nd', 'spell-scroll-3rd', 'spell-scroll-4th', 'spell-scroll-5th', 'spell-scroll-6th', 'spell-scroll-7th', 'spell-scroll-8th', 'spell-scroll-9th', 'spell-scroll-cantrip', 'torch') or p_cura is distinct from 0 then
        raise exception 'operacao_invalida' using errcode = '23514';
      end if;
  end case;
  end if;
  qtd := (item ->> 'quantity')::integer;
  p_maximo := least(p_maximo, private_ficha.teto_pv(s.draft));
  d := private_ficha.trocar_item(d, p_instancia, case when qtd > 1 then item || jsonb_build_object('quantity', qtd - 1) end);
  pv := private_ficha.inteiro(d -> 'currentHp', 0, 0, 1000000); novo_pv := pv;
  if coalesce(p_cura, 0) > 0 and pv < p_maximo then novo_pv := least(p_maximo, pv + p_cura); end if;
  d := d || jsonb_build_object('currentHp', novo_pv);
  d := private_ficha.com_movimento(d, case when novo_pv > pv then 'Usou {item}: +' || (novo_pv - pv) || ' PV' else 'Usou {item}' end, item ->> 'itemId');
  if pv = 0 and novo_pv > 0 then d := jsonb_set(d, '{play,morte}', '{"sucessos":0,"falhas":0}'::jsonb); end if;
  s := private_ficha.gravar(p_character_id, d, p_operacao, 'consumo');
  return private_ficha.resultado_item(s);
end $$;

create or replace function private_ficha.gravar(p_id uuid, p_draft jsonb, p_operacao uuid, p_tipo text) returns public.character_sheets
language plpgsql security definer set search_path = '' as $$
declare s public.character_sheets;
begin
  insert into private_ficha.operacao (txid, character_id, tipo) values (txid_current(), p_id, p_tipo);
  update public.character_sheets c set draft = p_draft,
         operacoes = (array_prepend(p_operacao::text, c.operacoes))[1:40]
   where c.character_id = p_id returning * into s;
  delete from private_ficha.operacao o where o.txid = txid_current() and o.character_id = p_id;
  return s;
end $$;

drop function private_ficha.validar_consumo(uuid, text, integer);
drop function private_ficha.morto(uuid, jsonb);

commit;
