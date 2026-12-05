-- 0030 — PROPOSTA, NÃO APLICADA. Requer 0029. Aplicar somente com autorização do responsável, seguindo docs/APLICAR-0030.md.
-- Nome ou alcunha: o título público deixa de usar a alcunha só por ela estar preenchida. Vale a preferência do dono
-- (personagens: `draft.nameDisplay`; NPCs: `codex.fields.nameDisplay`), e o padrão é sempre o nome. Nenhum nome, ID ou ficha muda:
-- só o título derivado das linhas públicas de personagens é recalculado.
-- Reversão em supabase/rollback/0030_nome_ou_alcunha_down.sql.
begin;
do $$ begin
 if to_regprocedure('public.codex_documents(uuid)') is null then raise exception 'migracao_0030_exige_0029'; end if;
 if to_regprocedure('private.nome_exibido(text,text,text)') is not null then raise exception 'migracao_0030_ja_aplicada'; end if;
end $$;

-- mesma regra de src/rules/nome-exibicao.ts
create function private.nome_exibido(p_nome text, p_alcunha text, p_preferencia text) returns text
language sql immutable set search_path = '' as $$
 select case
  when nullif(btrim(p_alcunha), '') is null or btrim(p_alcunha) = btrim(p_nome) then p_nome
  when p_preferencia = 'alias' then btrim(p_alcunha)
  when p_preferencia = 'both' then p_nome || ', ' || btrim(p_alcunha)
  else p_nome end
$$;
revoke all on function private.nome_exibido(text, text, text) from public, anon;
grant execute on function private.nome_exibido(text, text, text) to authenticated;

create or replace function private.titulo_publico(m jsonb) returns text
language sql immutable set search_path = '' as $$
  select left(coalesce(
    private.nome_exibido(nullif(btrim(m #>> '{identidadePublica,card,name}'), ''), m #>> '{identidadePublica,card,title}', m #>> '{identidadePublica,card,display}'),
    nullif(btrim(m #>> '{identidadePublica,card,title}'), ''),
    'Personagem'), 120)
$$;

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

create or replace function public.codex_public_title(p_entry uuid) returns text language sql stable security definer set search_path='' as $$
 select case when 'name'=any(c.revealed) then left(private.nome_exibido(n.title, case when 'nickname'=any(c.revealed) then n.meta#>>'{codex,nickname}' end,
    case when c.category='npc' then n.meta#>>'{codex,nameDisplay}' end), 120)
  when 'knownName'=any(c.revealed) and nullif(btrim(n.meta#>>'{codex,knownName}'),'') is not null then btrim(n.meta#>>'{codex,knownName}')
  when 'nickname'=any(c.revealed) and nullif(btrim(n.meta#>>'{codex,nickname}'),'') is not null then btrim(n.meta#>>'{codex,nickname}')
  else public.codex_neutral_title(c.category) end
 from public.campaign_codex c join public.notes n on n.id=c.id where c.id=p_entry
$$;

-- codex_save passa a aceitar o campo `nameDisplay` (o restante da função não muda)
do $$ declare f record; texto text; feitas integer := 0; begin
 for f in select p.oid from pg_proc p join pg_namespace s on s.oid=p.pronamespace
   where s.nspname in ('public','private','private_ficha') and p.prosrc like '%f.key not in (''nickname'',%' loop
  texto := replace(pg_get_functiondef(f.oid), 'f.key not in (''nickname'',', 'f.key not in (''nameDisplay'',''nickname'',');
  execute texto; feitas := feitas + 1;
 end loop;
 if feitas = 0 then raise exception 'migracao_0030_sem_codex_save'; end if;
end $$;

-- títulos já derivados da alcunha voltam ao nome. Os gatilhos ficam desligados só nesta transação: o de apresentação publicaria
-- a linha, e esta correção não pode mudar visibilidade, metadados nem datas.
alter table public.notes disable trigger user;
update public.notes set title = private.titulo_publico(meta)
 where kind = 'character' and meta ->> 'guiado' = 'true' and meta ? 'identidadePublica' and title is distinct from private.titulo_publico(meta);
alter table public.notes enable trigger user;
commit;
