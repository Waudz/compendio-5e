-- 0045: API de comércio por ofertas. Não modifica os estoques legados.
begin;

create table private_ficha.comercios (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  nome text not null check (length(btrim(nome)) between 1 and 80),
  financeiro uuid,
  version integer not null default 1
);
create index comercios_campanha on private_ficha.comercios(campaign_id);

create table private_ficha.comercio_vinculos (
  comercio uuid not null references private_ficha.comercios(id) on delete cascade,
  registro uuid not null references public.campaign_codex(id) on delete cascade,
  primary key (comercio, registro)
);
create index comercio_vinculos_registro on private_ficha.comercio_vinculos(registro);

create table private_ficha.comercio_ofertas (
  id uuid primary key default gen_random_uuid(),
  comercio uuid not null references private_ficha.comercios(id) on delete cascade,
  origem uuid not null,
  exemplar text not null check (length(exemplar) between 1 and 200),
  valor int,
  moeda text,
  check ((valor is null and moeda is null) or
         (valor is not null and moeda is not null and valor between 0 and 999999999 and moeda in ('cp','sp','ep','gp','pp'))),
  unique(comercio, origem, exemplar)
);
alter table private_ficha.comercios enable row level security;
alter table private_ficha.comercio_vinculos enable row level security;
alter table private_ficha.comercio_ofertas enable row level security;
revoke all on private_ficha.comercios, private_ficha.comercio_vinculos, private_ficha.comercio_ofertas from public, anon, authenticated;

-- Armazenamentos elegíveis incluem os recipientes de qualquer registro participante.
create function private_ficha.origens_comerciais(p_campaign uuid,p_comercio uuid)
returns table (id uuid, nome text, itens jsonb)
language sql stable security invoker set search_path='' as $$
  with vinculos as (
    select c.id,c.category,n.title
    from private_ficha.comercio_vinculos v
    join public.campaign_codex c on c.id=v.registro
    join public.notes n on n.id=c.id
    where v.comercio=p_comercio and c.campaign_id=p_campaign and c.deleted_at is null
  )
  select v.id,v.title,coalesce(s.draft->'inventory',i.items,'[]'::jsonb)
  from vinculos v
  left join public.character_sheets s on s.character_id=v.id and s.campaign_id=p_campaign
  left join public.codex_npc_inventory i on i.note_id=v.id
  where v.category='npc'
  union all
  select d.id,d.name,d.items from public.codex_storages d
  where d.campaign_id=p_campaign and d.kind in ('deposito','inventario_local')
    and exists (select 1 from vinculos v where v.id in (d.location_id,d.note_id))
$$;
revoke all on function private_ficha.origens_comerciais(uuid,uuid) from public,anon,authenticated;

create function public.codex_comercio_salvar(p_campaign uuid,p_comercio uuid,p_version int,p_nome text,p_vinculos uuid[],p_financeiro uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare id_ uuid;
begin
  perform private_ficha.mestre(p_campaign);
  if p_vinculos is null or cardinality(p_vinculos)>50 then raise exception 'vinculos_invalidos'; end if;
  if exists (
    select 1 from unnest(p_vinculos) v(id)
    where not exists (
      select 1 from public.campaign_codex c join public.notes n on n.id=c.id
      where c.id=v.id and c.campaign_id=p_campaign and c.deleted_at is null
        and (c.category='npc' or (c.category='location' and n.meta->'codex'->>'type' in
          ('Taverna','Bar','Hospedaria','Loja','Oficina','Castelo','Fortaleza','Torre','Templo','Residência',
           'Biblioteca','Porto','Fazenda','Mina','Estabelecimento','Construção','Outro')))
    )
  ) then raise exception 'vinculos_invalidos'; end if;
  if p_comercio is null then
    insert into private_ficha.comercios(campaign_id,nome) values(p_campaign,btrim(p_nome)) returning id into id_;
  else
    update private_ficha.comercios set nome=btrim(p_nome), version=version+1, financeiro=null
      where campaign_id=p_campaign and id=p_comercio and version=p_version returning id into id_;
    if not found then raise exception 'comercio_desatualizado'; end if;
  end if;
  delete from private_ficha.comercio_vinculos where comercio=id_ and not (registro=any(p_vinculos));
  insert into private_ficha.comercio_vinculos(comercio,registro)
    select id_, x from unnest(p_vinculos) x on conflict do nothing;
  if p_financeiro is not null then
    if not exists (select 1 from private_ficha.origens_comerciais(p_campaign,id_) o where o.id=p_financeiro) then
      raise exception 'saldo_comercial_invalido';
    end if;
    update private_ficha.comercios set financeiro=p_financeiro where id=id_;
  end if;
  return id_;
end $$;

create function public.codex_comercio_listar(p_campaign uuid,p_registro uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  perform private_ficha.mestre(p_campaign);
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', c.id,'nome',c.nome,'financeiro',c.financeiro,'version',c.version,
      'vinculos',coalesce((select jsonb_agg(v.registro order by v.registro) from private_ficha.comercio_vinculos v where v.comercio=c.id),'[]'::jsonb))
      order by c.nome,c.id)
    from private_ficha.comercios c
    where c.campaign_id=p_campaign
      and (p_registro is null or exists (select 1 from private_ficha.comercio_vinculos v where v.comercio=c.id and v.registro=p_registro))
  ),'[]'::jsonb);
end $$;

create function public.codex_comercio_inventarios(p_campaign uuid,p_comercio uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  perform private_ficha.mestre(p_campaign);
  if not exists (select 1 from private_ficha.comercios c where c.id=p_comercio and c.campaign_id=p_campaign) then
    raise exception 'comercio_indisponivel';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', o.id,'nome',o.nome,'itens',(
      select coalesce(jsonb_agg(jsonb_build_object('exemplar',i,'oferta',a.id,'valor',a.valor,'moeda',a.moeda)), '[]'::jsonb)
      from jsonb_array_elements(o.itens) i
      left join private_ficha.comercio_ofertas a on a.comercio=p_comercio and a.origem=o.id and a.exemplar=i->>'id'
    )) order by o.nome,o.id) from private_ficha.origens_comerciais(p_campaign,p_comercio) o
  ),'[]'::jsonb);
end $$;

-- Lote de preços e disponibilidade em uma gravação. Cada exemplar permanece na origem.
create function public.codex_comercio_ofertar(p_campaign uuid,p_comercio uuid,p_version int,p_linhas jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare l record;
begin
  perform private_ficha.mestre(p_campaign);
  if jsonb_typeof(p_linhas) is distinct from 'array' or jsonb_array_length(p_linhas) not between 1 and 100
    then raise exception 'operacao_invalida'; end if;
  update private_ficha.comercios set version=version+1 where campaign_id=p_campaign and id=p_comercio and version=p_version;
  if not found then raise exception 'comercio_desatualizado'; end if;
  for l in select * from jsonb_to_recordset(p_linhas) as x(origem uuid, exemplar text, disponivel boolean, valor int, moeda text) loop
    if l.disponivel is null or l.origem is null or l.exemplar is null then raise exception 'operacao_invalida'; end if;
    if l.disponivel then
      if not exists (select 1 from private_ficha.origens_comerciais(p_campaign,p_comercio) o,
        jsonb_array_elements(o.itens) i where o.id=l.origem and i->>'id'=l.exemplar) then raise exception 'exemplar_indisponivel'; end if;
      insert into private_ficha.comercio_ofertas(comercio,origem,exemplar,valor,moeda)
        values(p_comercio,l.origem,l.exemplar,l.valor,l.moeda)
        on conflict(comercio,origem,exemplar) do update set valor=excluded.valor,moeda=excluded.moeda;
    else
      delete from private_ficha.comercio_ofertas where comercio=p_comercio and origem=l.origem and exemplar=l.exemplar;
    end if;
  end loop;
end $$;

-- Mover os exemplares e debitar/creditar o titular escolhido é uma única transação.
create function public.codex_comercio_vender(p_campaign uuid,p_comercio uuid,p_version int,p_destino uuid,p_linhas jsonb,p_pagar boolean,p_operation uuid)
returns void language plpgsql security definer set search_path='' as $$
declare
  l record; a private_ficha.comercio_ofertas; c private_ficha.comercios;
  travar uuid; destinos uuid[]; origens uuid[]; ids uuid[]:='{}'; comprador jsonb; vendedor jsonb;
  totais jsonb:='{}'; debito jsonb; credito jsonb; m record; n int:=0;
begin
  perform private_ficha.mestre(p_campaign);
  if p_operation is null or p_destino is null or p_pagar is null or jsonb_typeof(p_linhas) is distinct from 'array'
    or jsonb_array_length(p_linhas) not between 1 and 60 then raise exception 'operacao_invalida'; end if;

  insert into public.codex_trades(operation,campaign_id) values(p_operation,p_campaign) on conflict do nothing;
  if not found then return; end if;
  select * into c from private_ficha.comercios where campaign_id=p_campaign and id=p_comercio for update;
  if not found or c.version is distinct from p_version then raise exception 'comercio_desatualizado'; end if;

  select coalesce(array_agg(o.id),'{}') into origens from private_ficha.origens_comerciais(p_campaign,p_comercio) o;
  if p_pagar and (c.financeiro is null or not (c.financeiro=any(origens)) or c.financeiro=p_destino)
    then raise exception 'saldo_comercial_invalido'; end if;
  destinos:=array[p_destino];
  if p_pagar then destinos:=destinos||c.financeiro; end if;

  for l in select * from jsonb_to_recordset(p_linhas) as x(oferta uuid, quantidade int, valor int, moeda text) loop
    select * into a from private_ficha.comercio_ofertas where id=l.oferta and comercio=p_comercio;
    if not found or not(a.origem=any(origens)) or a.origem=p_destino or l.oferta=any(ids)
      or l.quantidade is null or l.quantidade not between 1 and 9999 then raise exception 'operacao_invalida'; end if;
    ids:=ids||l.oferta;
    destinos:=destinos||a.origem;
    if p_pagar then
      if l.valor is null or l.valor not between 0 and 999999999 or coalesce(l.moeda,'') not in ('cp','sp','ep','gp','pp')
        then raise exception 'preco_invalido'; end if;
      totais:=totais||jsonb_build_object(l.moeda,coalesce((totais->>l.moeda)::bigint,0)+l.valor::bigint*l.quantidade);
    end if;
  end loop;

  -- Inclusive entre duas vendas que compartilham origens ou carteira.
  for travar in select distinct d from unnest(destinos) d order by d loop
    perform private_ficha.guardador(p_campaign,travar);
  end loop;

  select coalesce(array_agg(o.id),'{}') into origens from private_ficha.origens_comerciais(p_campaign,p_comercio) o;
  if p_pagar and not (c.financeiro=any(origens)) then raise exception 'saldo_comercial_invalido'; end if;
  for l in select * from jsonb_to_recordset(p_linhas) as x(oferta uuid, quantidade int) loop
    n:=n+1;
    select * into a from private_ficha.comercio_ofertas where id=l.oferta and comercio=p_comercio;
    if not (a.origem=any(origens)) then raise exception 'exemplar_indisponivel'; end if;
    perform public.codex_trade(p_campaign,a.origem,p_destino,a.exemplar,l.quantidade,null,md5(p_operation::text||':item:'||n)::uuid);
    if not exists (select 1 from private_ficha.origens_comerciais(p_campaign,p_comercio) o,
      jsonb_array_elements(o.itens) i where o.id=a.origem and i->>'id'=a.exemplar) then
      delete from private_ficha.comercio_ofertas where id=a.id;
    end if;
  end loop;

  if p_pagar then
    comprador:=private_ficha.guardador(p_campaign,p_destino);
    vendedor:=private_ficha.guardador(p_campaign,c.financeiro);
    debito:=comprador->'coins';
    credito:=vendedor->'coins';
    for m in select key,value from jsonb_each_text(totais) order by key loop
      if m.value::bigint=0 then continue; end if;
      debito:=private_ficha.pagar(debito,m.value::bigint,m.key);
      credito:=public.codex_npc_coins(credito,jsonb_build_object(m.key,m.value::bigint));
    end loop;
    perform private_ficha.guardar(p_destino,comprador->>'tipo',comprador->'items',debito,md5(p_operation::text||':debito')::uuid,null,null);
    perform private_ficha.guardar(c.financeiro,vendedor->>'tipo',vendedor->'items',credito,md5(p_operation::text||':credito')::uuid,null,null);
  end if;
end $$;

revoke all on function public.codex_comercio_salvar(uuid,uuid,int,text,uuid[],uuid),
 public.codex_comercio_listar(uuid,uuid), public.codex_comercio_inventarios(uuid,uuid),
 public.codex_comercio_ofertar(uuid,uuid,int,jsonb), public.codex_comercio_vender(uuid,uuid,int,uuid,jsonb,boolean,uuid)
 from public,anon;
grant execute on function public.codex_comercio_salvar(uuid,uuid,int,text,uuid[],uuid),
 public.codex_comercio_listar(uuid,uuid), public.codex_comercio_inventarios(uuid,uuid),
 public.codex_comercio_ofertar(uuid,uuid,int,jsonb), public.codex_comercio_vender(uuid,uuid,int,uuid,jsonb,boolean,uuid)
 to authenticated;
commit;
