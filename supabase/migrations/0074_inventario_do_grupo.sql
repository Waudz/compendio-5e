-- 0074: Inventário do Grupo. Um recipiente da campanha (codex_storages, kind 'grupo') que todo o grupo vê, com montarias e veículos.
-- Requer a 0033, 0044, 0048, 0061 e 0064. Aditiva: um valor novo de kind, uma coluna com padrão, uma regra de unicidade e funções novas.
-- Nada existente é reescrito: codex_trade, guardador e guardar continuam os mesmos (só são chamados).
-- Privacidade no banco: o jogador não lê codex_storages (a política continua só do mestre); ele recebe o inventário do grupo pela
-- função `codex_grupo`, que confere se ele é membro da campanha, e só vê as fichas dos próprios personagens.
-- Responsabilidades: o mestre gerencia (adiciona, edita, distribui, define montarias) pelas funções de recipiente que já existem;
-- o jogador pega para o próprio personagem, guarda do próprio personagem, consome e gasta. Toda operação é atômica e idempotente.

alter table public.codex_storages drop constraint codex_storages_kind_check;
alter table public.codex_storages add constraint codex_storages_kind_check
  check (kind in ('deposito', 'estoque', 'inventario_local', 'grupo'));
-- montarias e veículos do grupo: registros de NPC (instâncias do Bestiário) na ordem escolhida pelo mestre
alter table public.codex_storages add column mounts jsonb not null default '[]'::jsonb
  check (jsonb_typeof(mounts) = 'array' and jsonb_array_length(mounts) <= 50);
-- o inventário do grupo não pertence a NPC, local nem comércio
alter table public.codex_storages add constraint codex_storages_grupo_solto
  check (kind <> 'grupo' or (note_id is null and location_id is null and offer_commerce is null));
create unique index codex_storages_grupo_unico on public.codex_storages (campaign_id) where kind = 'grupo';

-- não vira outro tipo de recipiente, nenhum recipiente vira ele, e não é excluído enquanto a campanha existir
create function private_ficha.proteger_grupo() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if (old.kind = 'grupo') <> (new.kind = 'grupo') then raise exception 'inventario_do_grupo_fixo' using errcode = '23514'; end if;
    return new;
  end if;
  if old.kind = 'grupo' and exists (select 1 from public.campaigns c where c.id = old.campaign_id) then
    raise exception 'inventario_do_grupo_fixo' using errcode = '23514';
  end if;
  return old;
end $$;
revoke all on function private_ficha.proteger_grupo() from public, anon, authenticated;
create trigger proteger_grupo before update of kind or delete on public.codex_storages
  for each row execute function private_ficha.proteger_grupo();

create function public.codex_grupo_capability() returns boolean language sql stable security invoker set search_path = '' as $$ select true $$;

-- Personagem (ficha guiada, não NPC) que quem chama pode mover: o próprio, ou qualquer um da campanha se for o mestre.
create function private_ficha.personagem_do_grupo(p_campaign uuid, p_personagem uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.character_sheets s join public.notes n on n.id = s.character_id and n.kind = 'character' and n.deleted_at is null
                  where s.character_id = p_personagem and s.campaign_id = p_campaign
                    and (s.owner_id = (select auth.uid()) or public.is_master(p_campaign)))
$$;
revoke all on function private_ficha.personagem_do_grupo(uuid, uuid) from public, anon, authenticated;

-- Lê (e cria na primeira vez) o inventário do grupo. Inclui as montarias (só id e nome) e os inventários dos personagens que quem
-- chama pode mover, para a janela de guardar itens.
create function public.codex_grupo(p_campaign uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare g public.codex_storages; eu uuid := (select auth.uid()); mestre boolean;
begin
  if eu is null or not public.is_member(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  mestre := public.is_master(p_campaign);
  select * into g from public.codex_storages where campaign_id = p_campaign and kind = 'grupo';
  if not found then
    insert into public.codex_storages (campaign_id, name, kind) values (p_campaign, 'Inventário do grupo', 'grupo')
      on conflict (campaign_id) where kind = 'grupo' do nothing;
    select * into g from public.codex_storages where campaign_id = p_campaign and kind = 'grupo';
  end if;
  return jsonb_build_object('id', g.id, 'name', g.name, 'items', g.items, 'coins', g.coins, 'version', g.version, 'image', g.image,
    'mounts', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'title', n.title) order by m.ord)
       from jsonb_array_elements_text(g.mounts) with ordinality m(id, ord)
       join public.campaign_codex c on c.id::text = m.id and c.campaign_id = p_campaign and c.deleted_at is null
       join public.notes n on n.id = c.id and n.deleted_at is null), '[]'::jsonb),
    'personagens', coalesce((select jsonb_agg(jsonb_build_object('id', s.character_id, 'nome', n.title,
         'items', private_ficha.lista(s.draft -> 'inventory'), 'coins', public.codex_npc_coins(s.draft -> 'currency', '{}'::jsonb)) order by n.title)
       from public.character_sheets s join public.notes n on n.id = s.character_id and n.kind = 'character' and n.deleted_at is null
       where s.campaign_id = p_campaign and (s.owner_id = eu or mestre)), '[]'::jsonb));
end $$;

-- Move exemplares e moedas entre o inventário do grupo e um personagem. p_pegar: do grupo para o personagem; senão, do personagem
-- para o grupo. O exemplar continua o mesmo (aparência, base, identificação, nome próprio, cargas), como na codex_trade, e chega
-- desequipado. p_lines: [{item, quantity}]; p_coins: {cp,sp,ep,gp,pp} ou nulo. Qualquer recusa desfaz tudo; repetir não move de novo.
create function public.codex_grupo_mover(p_campaign uuid, p_personagem uuid, p_pegar boolean, p_lines jsonb, p_coins jsonb, p_operation uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare g uuid; de_id uuid; para_id uuid; de jsonb; para jsonb; l jsonb; item jsonb; tem int; q int; saida jsonb; ids text[] := '{}';
  k text; qm bigint; t1 bigint; t2 bigint; nd jsonb := '{}'::jsonb; np jsonb := '{}'::jsonb; mexe boolean := false; texto text; primeiro text;
begin
  if (select auth.uid()) is null or not public.is_member(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  if p_personagem is null or not private_ficha.personagem_do_grupo(p_campaign, p_personagem) then raise exception 'personagem_indisponivel' using errcode = '42501'; end if;
  if p_operation is null or p_pegar is null or jsonb_typeof(p_lines) is distinct from 'array' or jsonb_array_length(p_lines) > 200
     or (p_coins is not null and jsonb_typeof(p_coins) is distinct from 'object')
     or (p_coins is not null and exists (select 1 from jsonb_each(p_coins) c where c.key not in ('cp','sp','ep','gp','pp') or jsonb_typeof(c.value) <> 'number' or (c.value #>> '{}') !~ '^[0-9]{1,9}$'))
  then raise exception 'operacao_invalida' using errcode = '23514'; end if;
  mexe := p_coins is not null and exists (select 1 from jsonb_each(p_coins) c where (c.value #>> '{}')::bigint > 0);
  if jsonb_array_length(p_lines) = 0 and not mexe then raise exception 'operacao_invalida' using errcode = '23514'; end if;
  select id into g from public.codex_storages where campaign_id = p_campaign and kind = 'grupo';
  if g is null then raise exception 'grupo_indisponivel' using errcode = 'P0002'; end if;
  insert into public.codex_trades (operation, campaign_id) values (p_operation, p_campaign) on conflict do nothing;
  if not found then return; end if;   -- resposta perdida: já foi feito por inteiro
  if p_pegar then de_id := g; para_id := p_personagem; else de_id := p_personagem; para_id := g; end if;
  -- travas sempre na mesma ordem
  if de_id < para_id then de := private_ficha.guardador(p_campaign, de_id); para := private_ficha.guardador(p_campaign, para_id);
  else para := private_ficha.guardador(p_campaign, para_id); de := private_ficha.guardador(p_campaign, de_id); end if;
  for l in select e from jsonb_array_elements(p_lines) e loop
    if jsonb_typeof(l) is distinct from 'object' or coalesce(l ->> 'item', '') = '' or l ->> 'item' = any(ids)
       or jsonb_typeof(l -> 'quantity') is distinct from 'number' or (l ->> 'quantity') !~ '^[0-9]{1,4}$' or (l ->> 'quantity')::int < 1 then
      raise exception 'operacao_invalida' using errcode = '23514'; end if;
    ids := ids || (l ->> 'item'); q := (l ->> 'quantity')::int;
    select e into item from jsonb_array_elements(de -> 'items') e where e ->> 'id' = l ->> 'item';
    tem := (item ->> 'quantity')::int;
    if item is null or tem < q then raise exception 'quantidade_insuficiente' using errcode = '23514'; end if;
    primeiro := coalesce(primeiro, item ->> 'itemId');
    de := jsonb_set(de, '{items}', coalesce((select jsonb_agg(case when e ->> 'id' = l ->> 'item' then e || jsonb_build_object('quantity', tem - q) else e end order by n)
      from jsonb_array_elements(de -> 'items') with ordinality t(e, n) where not (e ->> 'id' = l ->> 'item' and tem = q)), '[]'::jsonb));
    saida := (select jsonb_object_agg(x.key, x.value) from jsonb_each(item) x
       where x.key in ('id','itemId','customName','objectId','baseItemId','imageId','proprio','sintonia','raridade','efeitos') or (x.key = 'gasto' and q = tem)
          or (x.key = 'description' and (para ->> 'tipo' <> 'ficha' or item ? 'proprio' or item ->> 'description' like E'⁣%')))
      || jsonb_build_object('quantity', q, 'equipped', false, 'origin', 'acquired');
    if q < tem or exists (select 1 from jsonb_array_elements(para -> 'items') e where e ->> 'id' = l ->> 'item') then saida := saida || jsonb_build_object('id', gen_random_uuid()::text); end if;
    para := jsonb_set(para, '{items}', (para -> 'items') || jsonb_build_array(saida));
  end loop;
  foreach k in array array['cp','sp','ep','gp','pp'] loop
    qm := coalesce((p_coins ->> k)::bigint, 0);
    t1 := case when jsonb_typeof(de -> 'coins' -> k) = 'number' then trunc((de -> 'coins' ->> k)::numeric)::bigint else 0 end;
    t2 := case when jsonb_typeof(para -> 'coins' -> k) = 'number' then trunc((para -> 'coins' ->> k)::numeric)::bigint else 0 end;
    if qm > t1 then raise exception 'moedas_insuficientes' using errcode = '23514'; end if;
    if t2 + qm > 999999999 then raise exception 'destino_cheio' using errcode = '23514'; end if;
    if qm > 0 or de -> 'coins' ? k then nd := nd || jsonb_build_object(k, t1 - qm); end if;
    if qm > 0 or para -> 'coins' ? k then np := np || jsonb_build_object(k, t2 + qm); end if;
  end loop;
  texto := case when jsonb_array_length(p_lines) = 1 then (p_lines -> 0 ->> 'quantity') || '× {item}'
                when jsonb_array_length(p_lines) > 1 then jsonb_array_length(p_lines) || ' itens' else 'moedas' end;
  perform private_ficha.guardar(de_id, de ->> 'tipo', de -> 'items', nd, p_operation,
    case when p_pegar then null else 'Guardou ' || texto || ' no inventário do grupo' end, case when jsonb_array_length(p_lines) = 1 then primeiro end);
  perform private_ficha.guardar(para_id, para ->> 'tipo', para -> 'items', np, md5(p_operation::text || ':grupo')::uuid,
    case when p_pegar then 'Pegou ' || texto || ' do inventário do grupo' else null end, case when jsonb_array_length(p_lines) = 1 then primeiro end);
end $$;

-- Consumo e gasto do grupo, por qualquer membro: tira unidades de um exemplar e/ou moedas. Repetir a operação não tira de novo.
create function public.codex_grupo_consumir(p_campaign uuid, p_item text, p_quantity int, p_coins jsonb, p_operation uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.codex_storages; item jsonb; tem int; itens jsonb; moedas jsonb; k text; qm bigint; t bigint;
begin
  if (select auth.uid()) is null or not public.is_member(p_campaign) then raise exception 'sem_permissao' using errcode = '42501'; end if;
  if p_operation is null or (p_item is null and p_coins is null) or (p_item is not null and (p_quantity is null or p_quantity < 1 or p_quantity > 9999))
     or (p_coins is not null and (jsonb_typeof(p_coins) is distinct from 'object'
         or exists (select 1 from jsonb_each(p_coins) c where c.key not in ('cp','sp','ep','gp','pp') or jsonb_typeof(c.value) <> 'number' or (c.value #>> '{}') !~ '^[0-9]{1,9}$')))
  then raise exception 'operacao_invalida' using errcode = '23514'; end if;
  insert into public.codex_trades (operation, campaign_id) values (p_operation, p_campaign) on conflict do nothing;
  if not found then return; end if;
  select * into g from public.codex_storages where campaign_id = p_campaign and kind = 'grupo' for update;
  if not found then raise exception 'grupo_indisponivel' using errcode = 'P0002'; end if;
  itens := g.items; moedas := g.coins;
  if p_item is not null then
    select e into item from jsonb_array_elements(g.items) e where e ->> 'id' = p_item;
    tem := (item ->> 'quantity')::int;
    if item is null or tem < p_quantity then raise exception 'quantidade_insuficiente' using errcode = '23514'; end if;
    itens := coalesce((select jsonb_agg(case when e ->> 'id' = p_item then e || jsonb_build_object('quantity', tem - p_quantity) else e end order by n)
      from jsonb_array_elements(g.items) with ordinality x(e, n) where not (e ->> 'id' = p_item and tem = p_quantity)), '[]'::jsonb);
  end if;
  if p_coins is not null then
    foreach k in array array['cp','sp','ep','gp','pp'] loop
      qm := coalesce((p_coins ->> k)::bigint, 0);
      if qm = 0 then continue; end if;
      t := case when jsonb_typeof(moedas -> k) = 'number' then trunc((moedas ->> k)::numeric)::bigint else 0 end;
      if qm > t then raise exception 'moedas_insuficientes' using errcode = '23514'; end if;
      moedas := moedas || jsonb_build_object(k, t - qm);
    end loop;
  end if;
  perform private_ficha.guardar(g.id, 'deposito', itens, moedas, p_operation, null, null);
end $$;

-- Montarias e veículos do grupo (só o mestre): lista de NPCs da campanha, sem repetição.
create function public.codex_grupo_montarias(p_campaign uuid, p_mounts uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private_ficha.mestre(p_campaign);
  if p_mounts is null or cardinality(p_mounts) > 50 or cardinality(p_mounts) <> (select count(distinct m) from unnest(p_mounts) m)
     or exists (select 1 from unnest(p_mounts) m where not exists (select 1 from public.campaign_codex c where c.id = m and c.campaign_id = p_campaign and c.category = 'npc' and c.deleted_at is null))
  then raise exception 'operacao_invalida' using errcode = '23514'; end if;
  update public.codex_storages set mounts = to_jsonb(p_mounts::text[]), version = version + 1, updated_at = now()
   where campaign_id = p_campaign and kind = 'grupo';
  if not found then raise exception 'grupo_indisponivel' using errcode = 'P0002'; end if;
end $$;

revoke all on function public.codex_grupo_capability(), public.codex_grupo(uuid), public.codex_grupo_mover(uuid, uuid, boolean, jsonb, jsonb, uuid),
  public.codex_grupo_consumir(uuid, text, int, jsonb, uuid), public.codex_grupo_montarias(uuid, uuid[]) from public, anon;
grant execute on function public.codex_grupo_capability(), public.codex_grupo(uuid), public.codex_grupo_mover(uuid, uuid, boolean, jsonb, jsonb, uuid),
  public.codex_grupo_consumir(uuid, text, int, jsonb, uuid), public.codex_grupo_montarias(uuid, uuid[]) to authenticated;
