-- 0069 — Chave do assistente. PROPOSTA, NÃO APLICADA. Aditiva: cria um schema privado, uma tabela de chaves,
-- um registro de uso e funções. Não altera nem lê dados existentes ao ser aplicada.
--
-- O mestre gera no app uma chave ligada a UMA campanha. Quem tem a chave (o conector do Claude)
-- age como esse mestre, só naquela campanha e só com estas ações: ler o Compêndio e as criações,
-- criar/editar monstros e itens próprios (`custom-…`) e criar/editar páginas (NPC, local,
-- organização, monstro, item). Nada é excluído por esta via. As permissões continuam sendo as
-- das funções que o app já usa (`codex_definition_save`, `codex_save`): a chave apenas diz
-- "quem" está chamando. A chave aparece uma vez; o banco guarda só o SHA-256. Revogar é imediato,
-- e a chave para de valer sozinha se o dono deixar de ser mestre da campanha.
begin;

create schema if not exists private_assistente;
revoke all on schema private_assistente from public, anon, authenticated;

create table private_assistente.chaves (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  nome text not null check (length(btrim(nome)) between 1 and 60),
  prefixo text not null check (prefixo ~ '^cmp_[0-9a-f]{6}$'),
  hash bytea not null unique,
  criada_em timestamptz not null default now(),
  usada_em timestamptz,
  revogada_em timestamptz
);
create index chaves_campanha on private_assistente.chaves(campaign_id) where revogada_em is null;

create table private_assistente.registro (
  id bigint generated always as identity primary key,
  chave_id uuid not null references private_assistente.chaves(id) on delete cascade,
  acao text not null,
  alvo text,
  quando timestamptz not null default now()
);
create index registro_chave on private_assistente.registro(chave_id, quando desc);

-- Gerar: só o mestre; no máximo 5 chaves ativas por campanha. Devolve o texto completo UMA vez.
create function public.assistant_key_create(p_campaign uuid, p_name text) returns text
language plpgsql security definer set search_path = '' as $$
declare segredo text;
begin
  if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  if (select count(*) from private_assistente.chaves where campaign_id = p_campaign and revogada_em is null) >= 5 then raise exception 'limite_de_chaves'; end if;
  segredo := 'cmp_' || replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into private_assistente.chaves(campaign_id, user_id, nome, prefixo, hash)
  values (p_campaign, auth.uid(), btrim(coalesce(p_name, '')), left(segredo, 10), sha256(convert_to(segredo, 'UTF8')));
  return segredo;
end $$;

create function public.assistant_keys(p_campaign uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'prefixo', c.prefixo, 'criadaEm', c.criada_em,
      'usadaEm', c.usada_em, 'minha', c.user_id = auth.uid()) order by c.criada_em desc)
    from private_assistente.chaves c where c.campaign_id = p_campaign and c.revogada_em is null), '[]'::jsonb);
end $$;

create function public.assistant_key_revoke(p_campaign uuid, p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  update private_assistente.chaves set revogada_em = now() where id = p_id and campaign_id = p_campaign and revogada_em is null;
end $$;

create function public.assistant_capability() returns boolean language sql immutable set search_path = '' as $$ select true $$;

-- Ponto de entrada do conector. Recebe a chave, assume a identidade do dono SÓ nesta transação
-- e despacha para as funções do app. Ações fora da lista são recusadas.
create function public.assistant_call(p_key text, p_action text, p_args jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare k private_assistente.chaves; cid uuid; a jsonb := coalesce(p_args, '{}'::jsonb); r jsonb; v int; def text; e uuid;
begin
  if p_key is null or p_key !~ '^cmp_[0-9a-f]{64}$' then raise exception 'chave_invalida' using errcode = '28000'; end if;
  select * into k from private_assistente.chaves where hash = sha256(convert_to(p_key, 'UTF8')) and revogada_em is null;
  if k.id is null then raise exception 'chave_invalida' using errcode = '28000'; end if;
  perform set_config('request.jwt.claim.sub', k.user_id::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', k.user_id, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  cid := k.campaign_id;
  if not public.is_master(cid) then raise exception 'chave_sem_mestre' using errcode = '42501'; end if;
  update private_assistente.chaves set usada_em = now() where id = k.id;

  if p_action = 'campanha' then
    r := (select jsonb_build_object('id', c.id, 'nome', c.name) from public.campaigns c where c.id = cid);
  elsif p_action = 'listar' then
    r := jsonb_build_object(
      'paginas', (select coalesce(jsonb_agg(jsonb_build_object('id', x->>'id', 'categoria', x->>'category', 'titulo', x->>'title',
                    'definitionId', x->>'definitionId', 'versao', (x->>'version')::int)), '[]'::jsonb) from jsonb_array_elements(to_jsonb(public.codex_list(cid))) x),
      'criacoes', (select coalesce(jsonb_agg(jsonb_build_object('tipo', d.kind, 'definitionId', d.definition_id, 'nome', d.data#>>'{definition,nome}',
                    'versao', d.version, 'propria', d.definition_id like 'custom-%') order by d.updated_at desc), '[]'::jsonb)
                   from public.campaign_definitions d where d.campaign_id = cid));
  elsif p_action = 'ler_criacao' then
    r := (select jsonb_build_object('tipo', d.kind, 'definitionId', d.definition_id, 'versao', d.version, 'dados', d.data)
          from public.campaign_definitions d where d.campaign_id = cid and d.kind = a->>'tipo' and d.definition_id = a->>'definitionId');
  elsif p_action = 'salvar_criacao' then
    def := a->>'definitionId';
    if a->>'tipo' not in ('monster', 'item') or def is null or def !~ '^custom-[0-9a-f-]{36}$' then raise exception 'so_criacoes_proprias'; end if;
    v := public.codex_definition_save(cid, a->>'tipo', def, coalesce((a->>'versao')::int, 0), null, a->'dados', a->'ficha', null);
    r := jsonb_build_object('definitionId', def, 'versao', v);
  elsif p_action = 'ler_pagina' then
    e := (a->>'id')::uuid;
    r := (select jsonb_build_object('id', n.id, 'categoria', c.category, 'titulo', n.title, 'descricao', n.content, 'campos', n.meta->'codex',
            'segredo', n.meta->>'secret', 'definitionId', c.definition_id, 'versao', c.version)
          from public.campaign_codex c join public.notes n on n.id = c.id where c.id = e and c.campaign_id = cid and c.deleted_at is null);
  elsif p_action = 'salvar_pagina' then
    if a#>>'{dados,category}' not in ('npc', 'location', 'organization', 'monster', 'item') then raise exception 'categoria_invalida'; end if;
    e := public.codex_save(cid, nullif(a->>'id', '')::uuid, coalesce((a->>'versao')::int, 0), a->'dados');
    r := jsonb_build_object('id', e, 'versao', (select version from public.campaign_codex x where x.id = e));
  else
    raise exception 'acao_desconhecida';
  end if;

  insert into private_assistente.registro(chave_id, acao, alvo) values (k.id, p_action, coalesce(a->>'definitionId', a->>'id', r->>'id'));
  return r;
end $$;

revoke all on function public.assistant_key_create(uuid, text), public.assistant_keys(uuid), public.assistant_key_revoke(uuid, uuid),
  public.assistant_capability(), public.assistant_call(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.assistant_key_create(uuid, text), public.assistant_keys(uuid), public.assistant_key_revoke(uuid, uuid),
  public.assistant_capability() to authenticated;
-- o conector chama com a chave pública do projeto (anon): a própria chave do assistente é a credencial
grant execute on function public.assistant_call(text, text, jsonb) to anon, authenticated;

commit;
