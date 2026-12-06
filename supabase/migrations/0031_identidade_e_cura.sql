-- 0031 — PROPOSTA, NÃO APLICADA. Requer 0030. Aplicar somente com autorização do responsável, seguindo docs/APLICAR-0031.md.
-- Identidade: visibilidade por campo (descrição, ocupação, naturalidade, residência). Nenhum dado é alterado: sem escolha gravada,
-- vale o comportamento de antes (só a descrição é pública).
-- Consumíveis: uso em outro personagem; sair de 0 PV tira a inconsciência; consumível não ressuscita.
-- Reversão em supabase/rollback/0031_identidade_e_cura_down.sql.
begin;
do $$ begin
 if to_regprocedure('private.nome_exibido(text,text,text)') is null then raise exception 'migracao_0031_exige_0030'; end if;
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
  -- visibilidade por campo (0031): escolhas booleanas e os campos de origem publicados
  if st ? 'visibility' then
    if jsonb_typeof(st -> 'visibility') <> 'object' then return false; end if;
    for k, v in select * from jsonb_each(st -> 'visibility') loop
      if k not in ('description', 'occupation', 'birthplace', 'residence') or jsonb_typeof(v) <> 'boolean' then return false; end if;
    end loop;
    st := st - 'visibility';
  end if;
  foreach f in array array['occupation', 'birthplace', 'residence'] loop
    if card ? f then
      if jsonb_typeof(card -> f) <> 'string' or length(card ->> f) > 120 then return false; end if;
      card := card - f;
    end if;
  end loop;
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
  raca text; classe text; descricao text; vis jsonb; origem jsonb := '{}'::jsonb; par record;
begin
  st := st || jsonb_build_object('level', coalesce(st -> 'level', real_));
  -- os nomes em português de raça e classe vêm da ficha (`publicLabels`); sem eles, mantém o que já estava publicado
  raca := private_ficha.campo(st -> 'race', coalesce(ficha #>> '{publicLabels,race}', antigo ->> 'race'));
  classe := private_ficha.campo(st -> 'characterClass', coalesce(ficha #>> '{publicLabels,characterClass}', antigo ->> 'characterClass'));
  -- visibilidade por campo (0031): sem escolha, só a descrição é pública; a descrição escondida não fica na linha pública
  vis := case when jsonb_typeof(st -> 'visibility') = 'object' then st -> 'visibility' end;
  descricao := case when vis -> 'description' is distinct from 'false'::jsonb then coalesce(st ->> 'description', '') else '' end;
  for par in select * from (values ('occupation', 'ocupacao'), ('birthplace', 'naturalidade'), ('residence', 'residencia')) as t(publica, ficha_) loop
    if vis -> par.publica = 'true'::jsonb and nullif(btrim(ficha #>> array['story', par.ficha_]), '') is not null then
      origem := origem || jsonb_build_object(par.publica, left(btrim(ficha #>> array['story', par.ficha_]), 120));
    end if;
  end loop;
  return jsonb_build_object('settings', jsonb_build_object(
      'imageUrl', null, 'title', '', 'name', private_ficha.escolha(st -> 'name'), 'surname', private_ficha.escolha(st -> 'surname'),
      'race', private_ficha.escolha(st -> 'race'), 'characterClass', private_ficha.escolha(st -> 'characterClass'),
      'level', private_ficha.escolha(st -> 'level'), 'description', descricao)
      || case when vis is null then '{}'::jsonb else jsonb_build_object('visibility', vis) end,
    'card', jsonb_build_object(
    'imageUrl', private_ficha.retrato(ficha ->> 'portrait', campanha),
    'title', coalesce(private_ficha.campo(st -> 'surname', ficha ->> 'nickname'), ''),
    'name', private_ficha.campo(st -> 'name', ficha ->> 'name'),
    'surname', null, 'race', raca, 'characterClass', classe,
    'level', private_ficha.campo(st -> 'level', ficha ->> 'level'),
    'description', descricao)
    || origem
    || case when ficha ->> 'nameDisplay' in ('alias', 'both') then jsonb_build_object('display', ficha ->> 'nameDisplay') else '{}'::jsonb end);
end $$;

create function private_ficha.morto(p_id uuid, d jsonb) returns boolean language sql stable security definer set search_path = '' as $$
  select private_ficha.inteiro(d #> '{play,morte,falhas}', 0, 0, 3) >= 3
      or exists (select 1 from public.character_life l where l.note_id = p_id and l.estado = 'morto')
$$;
revoke all on function private_ficha.morto(uuid, jsonb) from public, anon, authenticated;

-- Todo caminho que muda o estado vital passa por aqui: sair de 0 PV zera as salvaguardas contra a morte e tira a inconsciência
-- (as demais condições, inclusive Caído, ficam). Consumível não ressuscita.
create or replace function private_ficha.gravar(p_id uuid, p_draft jsonb, p_operacao uuid, p_tipo text) returns public.character_sheets
language plpgsql security definer set search_path = '' as $$
declare s public.character_sheets; antes jsonb; pv_antes integer; pv_depois integer; d jsonb := p_draft; jogo jsonb;
begin
  select c.draft into antes from public.character_sheets c where c.character_id = p_id;
  pv_antes := private_ficha.inteiro(antes -> 'currentHp', 0, 0, 1000000);
  pv_depois := private_ficha.inteiro(d -> 'currentHp', 0, 0, 1000000);
  if p_tipo = 'consumo' and pv_depois > pv_antes and private_ficha.morto(p_id, antes) then
    raise exception 'personagem_morto' using errcode = '23514';
  end if;
  if pv_antes = 0 and pv_depois > 0 then
    jogo := case when jsonb_typeof(d -> 'play') = 'object' then d -> 'play' else '{}'::jsonb end;
    d := d || jsonb_build_object('play', jogo || jsonb_build_object(
      'morte', jsonb_build_object('sucessos', 0, 'falhas', 0),
      'condicoes', coalesce((select jsonb_agg(e order by n) from jsonb_array_elements(private_ficha.lista(jogo -> 'condicoes')) with ordinality t(e, n) where e #>> '{}' <> 'Inconsciente'), '[]'::jsonb)));
  end if;
  insert into private_ficha.operacao (txid, character_id, tipo) values (txid_current(), p_id, p_tipo);
  update public.character_sheets c set draft = d,
         operacoes = (array_prepend(p_operacao::text, c.operacoes))[1:40]
   where c.character_id = p_id returning * into s;
  delete from private_ficha.operacao o where o.txid = txid_current() and o.character_id = p_id;
  return s;
end $$;

-- As mesmas regras de consumo da 0019, agora num lugar só (uso próprio e em outro personagem).
create function private_ficha.validar_consumo(p_campaign uuid, p_item text, p_cura integer) returns void
language plpgsql security definer set search_path = '' as $$
declare def jsonb; formula text[];
begin
  select x.data -> 'definition' into def from public.campaign_definitions x where x.campaign_id = p_campaign and x.kind = 'item' and x.definition_id = p_item;
  formula := regexp_match(def ->> 'cura', '^([0-9]{1,3})d([0-9]{1,3})([+]([0-9]{1,4}))?$');
  if formula is not null then
    if p_cura is null or p_cura not between formula[1]::integer + coalesce(formula[4], '0')::integer and formula[1]::integer * formula[2]::integer + coalesce(formula[4], '0')::integer then raise exception 'operacao_invalida' using errcode = '23514'; end if;
  elsif coalesce(def ->> 'categoria', '') in ('pocao', 'pergaminho') then
    if p_cura is distinct from 0 then raise exception 'operacao_invalida' using errcode = '23514'; end if;
  else
  case p_item
    when 'potion-of-healing-common' then if p_cura is null or p_cura not between 4 and 10 then raise exception 'operacao_invalida' using errcode = '23514'; end if;
    when 'potion-of-healing-greater' then if p_cura is null or p_cura not between 8 and 20 then raise exception 'operacao_invalida' using errcode = '23514'; end if;
    when 'potion-of-healing-superior' then if p_cura is null or p_cura not between 16 and 40 then raise exception 'operacao_invalida' using errcode = '23514'; end if;
    when 'potion-of-healing-supreme' then if p_cura is null or p_cura not between 30 and 60 then raise exception 'operacao_invalida' using errcode = '23514'; end if;
    else
      if p_item is null or p_item not in ('acid-vial', 'alchemists-fire-flask', 'antitoxin-vial', 'block-of-incense', 'candle', 'chalk-1-piece', 'holy-water-flask', 'oil-flask', 'oil-of-etherealness', 'oil-of-sharpness', 'oil-of-slipperiness', 'paper-one-sheet', 'parchment-one-sheet', 'perfume-vial', 'philter-of-love', 'poison-basic-vial', 'potion-of-animal-friendship', 'potion-of-clairvoyance', 'potion-of-climbing', 'potion-of-diminution', 'potion-of-flying', 'potion-of-gaseous-form', 'potion-of-giant-strength-cloud', 'potion-of-giant-strength-fire', 'potion-of-giant-strength-frost', 'potion-of-giant-strength-hill', 'potion-of-giant-strength-stone', 'potion-of-giant-strength-storm', 'potion-of-growth', 'potion-of-heroism', 'potion-of-invisibility', 'potion-of-mind-reading', 'potion-of-poison', 'potion-of-resistance-acid', 'potion-of-resistance-cold', 'potion-of-resistance-fire', 'potion-of-resistance-force', 'potion-of-resistance-lightning', 'potion-of-resistance-necrotic', 'potion-of-resistance-poison', 'potion-of-resistance-psychic', 'potion-of-resistance-radiant', 'potion-of-resistance-thunder', 'potion-of-speed', 'potion-of-water-breathing', 'rations-1-day', 'sealing-wax', 'soap', 'spell-scroll-1st', 'spell-scroll-2nd', 'spell-scroll-3rd', 'spell-scroll-4th', 'spell-scroll-5th', 'spell-scroll-6th', 'spell-scroll-7th', 'spell-scroll-8th', 'spell-scroll-9th', 'spell-scroll-cantrip', 'torch') or p_cura is distinct from 0 then
        raise exception 'operacao_invalida' using errcode = '23514';
      end if;
  end case;
  end if;
end $$;
revoke all on function private_ficha.validar_consumo(uuid, text, integer) from public, anon, authenticated;

create or replace function public.usar_consumivel(p_character_id uuid, p_instancia text, p_cura integer, p_maximo integer, p_operacao uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.character_sheets; d jsonb; item jsonb; qtd integer; pv integer; novo_pv integer;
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
  perform private_ficha.validar_consumo(s.campaign_id, item ->> 'itemId', p_cura);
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

-- Usa uma unidade do item de `p_character_id` para curar `p_alvo`, tudo ou nada. Quem usa nunca recebe os dados do alvo.
-- O máximo do alvo vem da ficha dele (`pvMaximo`, publicado pelo aplicativo) ou do combate; sem ele, nada é feito.
create function public.usar_consumivel_em(p_character_id uuid, p_instancia text, p_cura integer, p_alvo uuid, p_operacao uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o public.character_sheets; t public.character_sheets; de jsonb; para jsonb; item jsonb; qtd integer; pv integer; novo_pv integer; maximo integer; nome_alvo text; nome_origem text;
begin
  if p_operacao is null or p_instancia is null or p_alvo is null or p_alvo = p_character_id or p_cura is null or p_cura < 1 or p_cura > 1000000 then
    raise exception 'operacao_invalida' using errcode = '23514';
  end if;
  perform 1 from public.character_sheets c where c.character_id in (p_character_id, p_alvo) order by c.character_id for update;
  o := private_ficha.travar(p_character_id);
  if p_operacao::text = any (o.operacoes) then return private_ficha.resultado_item(o); end if;
  select * into t from public.character_sheets c where c.character_id = p_alvo and c.campaign_id = o.campaign_id;
  if not found or (private.npc_do_compendio(p_alvo) and not public.is_master(o.campaign_id)) then raise exception 'alvo_invalido' using errcode = 'P0002'; end if;
  de := o.draft; para := t.draft; item := private_ficha.item_de(de, p_instancia);
  if item is null then raise exception 'item_inexistente' using errcode = 'P0002'; end if;
  perform private_ficha.validar_consumo(o.campaign_id, item ->> 'itemId', p_cura);
  if private_ficha.morto(p_alvo, para) then raise exception 'personagem_morto' using errcode = '23514'; end if;
  maximo := case when jsonb_typeof(para -> 'pvMaximo') = 'number' then private_ficha.inteiro(para -> 'pvMaximo', 1, 1, 1000000) end;
  if maximo is null then select k.max_hp into maximo from public.character_combat_status k where k.character_id = p_alvo; end if;
  if maximo is null or maximo < 1 then raise exception 'maximo_desconhecido' using errcode = '23514'; end if;
  maximo := least(maximo, private_ficha.teto_pv(para));
  pv := private_ficha.inteiro(para -> 'currentHp', 0, 0, 1000000); novo_pv := pv;
  if pv < maximo then novo_pv := least(maximo, pv + p_cura); end if;
  qtd := (item ->> 'quantity')::integer;
  de := private_ficha.trocar_item(de, p_instancia, case when qtd > 1 then item || jsonb_build_object('quantity', qtd - 1) end);
  select left(coalesce(nullif(btrim(n.title), ''), 'outro personagem'), 60) into nome_alvo from public.notes n where n.id = p_alvo;
  select left(coalesce(nullif(btrim(n.title), ''), 'outro personagem'), 60) into nome_origem from public.notes n where n.id = p_character_id;
  de := private_ficha.com_movimento(de, 'Usou {item} em ' || coalesce(nome_alvo, 'outro personagem'), item ->> 'itemId');
  para := para || jsonb_build_object('currentHp', novo_pv);
  para := private_ficha.com_movimento(para, 'Recebeu cura de ' || coalesce(nome_origem, 'outro personagem') || ' ({item}): +' || greatest(0, novo_pv - pv) || ' PV', item ->> 'itemId');
  perform private_ficha.gravar(p_alvo, para, p_operacao, 'consumo');
  o := private_ficha.gravar(p_character_id, de, p_operacao, 'consumo');
  return private_ficha.resultado_item(o);
end $$;
revoke all on function public.usar_consumivel_em(uuid, text, integer, uuid, uuid) from public, anon;
grant execute on function public.usar_consumivel_em(uuid, text, integer, uuid, uuid) to authenticated;

-- O aplicativo de quem controla o personagem registra o PV máximo calculado; não é uma edição da ficha (a revisão não avança).
create function public.publicar_pv_maximo(p_character_id uuid, p_maximo integer) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.character_sheets;
begin
  if p_maximo is null or p_maximo < 1 then raise exception 'operacao_invalida' using errcode = '23514'; end if;
  s := private_ficha.travar(p_character_id);
  if s.draft -> 'pvMaximo' is not distinct from to_jsonb(least(p_maximo, private_ficha.teto_pv(s.draft))) then return; end if;
  perform private_ficha.gravar(p_character_id, s.draft || jsonb_build_object('pvMaximo', least(p_maximo, private_ficha.teto_pv(s.draft))), gen_random_uuid(), 'vitais');   -- como as operações vitais: não avança a revisão
end $$;
revoke all on function public.publicar_pv_maximo(uuid, integer) from public, anon;
grant execute on function public.publicar_pv_maximo(uuid, integer) to authenticated;

commit;
