-- Reversão da 0030: volta à derivação anterior do título. A preferência gravada nas fichas e nos NPCs permanece (é ignorada).
begin;
alter table public.notes disable trigger user;
update public.notes set meta = meta #- '{identidadePublica,card,display}' where meta #> '{identidadePublica,card,display}' is not null;
create or replace function private.titulo_publico(m jsonb) returns text
language sql immutable set search_path = '' as $$
  select left(coalesce(nullif(btrim(m #>> '{identidadePublica,card,title}'), ''),
                       nullif(btrim(concat_ws(' ', m #>> '{identidadePublica,card,name}', m #>> '{identidadePublica,card,surname}')), ''),
                       'Personagem'), 120)
$$;
update public.notes set title = private.titulo_publico(meta)
 where kind = 'character' and meta ->> 'guiado' = 'true' and meta ? 'identidadePublica' and title is distinct from private.titulo_publico(meta);
alter table public.notes enable trigger user;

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
    'description', coalesce(st ->> 'description', '')));
end $$;

create or replace function public.codex_public_title(p_entry uuid) returns text language sql stable security definer set search_path='' as $$
 select case when 'name'=any(c.revealed) then n.title
  when 'knownName'=any(c.revealed) and nullif(btrim(n.meta#>>'{codex,knownName}'),'') is not null then btrim(n.meta#>>'{codex,knownName}')
  when 'nickname'=any(c.revealed) and nullif(btrim(n.meta#>>'{codex,nickname}'),'') is not null then btrim(n.meta#>>'{codex,nickname}')
  else public.codex_neutral_title(c.category) end
 from public.campaign_codex c join public.notes n on n.id=c.id where c.id=p_entry
$$;

do $$ declare f record; begin
 for f in select p.oid from pg_proc p join pg_namespace s on s.oid=p.pronamespace
   where s.nspname in ('public','private','private_ficha') and p.prosrc like '%''nameDisplay'',''nickname'',%' loop
  execute replace(pg_get_functiondef(f.oid), '''nameDisplay'',''nickname'',', '''nickname'',');
 end loop;
end $$;
drop function private.nome_exibido(text, text, text);
commit;
