-- 0064: PROPOSTA, NÃO APLICADA. Requer 0063 (aplicada, 20261212112453). Sem alteração automática de itens ou ofertas existentes.
begin;
alter table private_ficha.comercios add column service_storage uuid unique references public.codex_storages(id) on delete set null;
alter table public.codex_storages add column offer_commerce uuid references private_ficha.comercios(id) on delete set null;
alter table private_ficha.comercio_ofertas add column unlimited boolean not null default false;
create table private_ficha.comercio_origens(comercio uuid references private_ficha.comercios(id) on delete cascade,storage uuid references public.codex_storages(id) on delete cascade,primary key(comercio,storage));
alter table private_ficha.comercio_origens enable row level security;
revoke all on private_ficha.comercio_origens from public,anon,authenticated;
create function public.codex_commercial_v2_capability() returns boolean language sql stable security invoker set search_path='' as $$select true$$;

create function public.codex_comercio_preparar(p_campaign uuid,p_comercio uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare c private_ficha.comercios; id_ uuid; npc uuid; local_ uuid;
begin
 perform private_ficha.mestre(p_campaign);
 select * into c from private_ficha.comercios where id=p_comercio and campaign_id=p_campaign for update;
 if not found then raise exception 'comercio_indisponivel'; end if;
 if c.service_storage is not null then return c.service_storage; end if;
 select v.registro into npc from private_ficha.comercio_vinculos v join public.campaign_codex n on n.id=v.registro where v.comercio=c.id and n.category='npc' order by v.registro limit 1;
 select v.registro into local_ from private_ficha.comercio_vinculos v join public.campaign_codex n on n.id=v.registro where v.comercio=c.id and n.category='location' order by v.registro limit 1;
 id_:=public.codex_storage_save(p_campaign,null,npc,c.nome,'estoque',local_);
 update public.codex_storages set offer_commerce=c.id where id=id_;
 update private_ficha.comercios set service_storage=id_,financeiro=coalesce(financeiro,npc,id_),version=version+1 where id=c.id;
 return id_;
end $$;

-- Modelo aplicado explicitamente, na mesma transação. Deduplicação também no servidor, sem substituir preço ou exemplar existente.
create function public.codex_commercial_import(p_campaign uuid,p_storage uuid,p_version int,p_items jsonb,p_prices jsonb,p_services jsonb,p_unlimited text[]) returns void
language plpgsql security definer set search_path='' as $$
declare d public.codex_storages; i jsonb; s jsonb; novos jsonb:='[]'; precos jsonb; servicos jsonb; ilimitados text[]; c uuid;
begin
 perform private_ficha.mestre(p_campaign);
 select * into d from public.codex_storages where id=p_storage and campaign_id=p_campaign and kind='estoque' for update;
 if not found or d.version is distinct from p_version then raise exception 'conflito_de_versao'; end if;
 perform public.codex_npc_inventory_check(p_items,'{}');
 if jsonb_typeof(p_services) is distinct from 'array' or jsonb_typeof(p_prices) is distinct from 'object' or p_unlimited is null then raise exception 'operacao_invalida'; end if;
 select id into c from private_ficha.comercios where service_storage=d.id;
 precos:=d.prices;servicos:=d.services;ilimitados:=d.unlimited;
 for i in select * from jsonb_array_elements(p_items) loop
  if exists(select 1 from jsonb_array_elements(d.items||novos) a where a->>'itemId'=i->>'itemId')
   or (c is not null and exists(select 1 from private_ficha.origens_comerciais(p_campaign,c) o, jsonb_array_elements(o.itens) a where a->>'itemId'=i->>'itemId' and exists(select 1 from private_ficha.comercio_ofertas f where f.comercio=c and f.origem=o.id and f.exemplar=a->>'id'))) then continue; end if;
  novos:=novos||jsonb_build_array(i);
  if p_prices ? (i->>'id') then precos:=precos||jsonb_build_object(i->>'id',p_prices->(i->>'id')); end if;
  if i->>'id'=any(p_unlimited) then ilimitados:=ilimitados||(i->>'id'); end if;
 end loop;
 for s in select * from jsonb_array_elements(p_services) loop
  if not exists(select 1 from jsonb_array_elements(servicos) a where (s->>'catalogId' is not null and a->>'catalogId'=s->>'catalogId') or lower(btrim(a->>'name'))=lower(btrim(s->>'name'))) then servicos:=servicos||jsonb_build_array(s); end if;
 end loop;
 perform public.codex_storage_content(p_campaign,d.id,d.version,d.items||novos,d.coins,precos);
 perform public.codex_commercial_content(p_campaign,d.id,d.version+1,servicos,ilimitados);
 if c is not null then
  insert into private_ficha.comercio_ofertas(comercio,origem,exemplar,valor,moeda,unlimited)
   select c,d.id,e->>'id',(precos->(e->>'id')->>'v')::int,precos->(e->>'id')->>'u',e->>'id'=any(ilimitados) from jsonb_array_elements(novos) e on conflict do nothing;
  update private_ficha.comercios set version=version+1 where id=c;
 end if;
end $$;

create function public.codex_comercio_unlimited(p_campaign uuid,p_comercio uuid,p_oferta uuid,p_unlimited boolean) returns void
language plpgsql security definer set search_path='' as $$
declare a private_ficha.comercio_ofertas; item jsonb;
begin
 perform private_ficha.mestre(p_campaign);
 perform 1 from private_ficha.comercios where id=p_comercio and campaign_id=p_campaign for update;
 if not found or p_unlimited is null then raise exception 'comercio_indisponivel'; end if;
 select * into a from private_ficha.comercio_ofertas where id=p_oferta and comercio=p_comercio;
 select i into item from private_ficha.origens_comerciais(p_campaign,p_comercio) o,jsonb_array_elements(o.itens) i where o.id=a.origem and i->>'id'=a.exemplar;
 if item is null then raise exception 'exemplar_indisponivel'; end if;
 if p_unlimited and (not exists(select 1 from private_ficha.commercial_common_items x where x.item_id=item->>'itemId') or item ?| array['proprio','objectId','baseItemId','raridade','efeitos','gasto','sintonia']) then raise exception 'ilimitado_somente_mundano'; end if;
 update private_ficha.comercio_ofertas set unlimited=p_unlimited where id=a.id;
 update public.codex_storages set unlimited=case when p_unlimited then array(select distinct x from unnest(unlimited||a.exemplar) x) else array_remove(unlimited,a.exemplar) end,version=version+1 where id=a.origem and kind='estoque';
 update private_ficha.comercios set version=version+1 where id=p_comercio;
end $$;

-- Exclusão explícita e versionada. Desvincular continua sendo codex_storage_link / atualização do encontro.
create function public.codex_storage_delete(p_campaign uuid,p_storage uuid,p_version int) returns void
language plpgsql security definer set search_path='' as $$
declare d public.codex_storages;
begin
 perform private_ficha.mestre(p_campaign);
 select * into d from public.codex_storages where campaign_id=p_campaign and id=p_storage for update;
 if not found or d.version is distinct from p_version then raise exception 'conflito_de_versao'; end if;
 delete from private_ficha.comercios where campaign_id=p_campaign and service_storage=d.id;
 delete from private_ficha.comercio_ofertas where origem=d.id;
 update public.campaign_encounters set state=jsonb_set(state,'{encontros}',coalesce((select jsonb_agg(case when e ? 'armazenamentos' then jsonb_set(e,'{armazenamentos}',coalesce((select jsonb_agg(x) from jsonb_array_elements(e->'armazenamentos') x where x#>>'{}'<>d.id::text),'[]')) else e end order by n) from jsonb_array_elements(state->'encontros') with ordinality t(e,n)),'[]')),version=version+1
 where campaign_id=p_campaign and exists(select 1 from jsonb_array_elements(state->'encontros') e where e->'armazenamentos' ? d.id::text);
 delete from public.codex_storages where id=d.id;
end $$;

create function public.codex_comercio_delete(p_campaign uuid,p_comercio uuid,p_version int) returns void
language plpgsql security definer set search_path='' as $$
declare c private_ficha.comercios; d public.codex_storages;
begin
 perform private_ficha.mestre(p_campaign);
 select * into c from private_ficha.comercios where id=p_comercio and campaign_id=p_campaign for update;
 if not found or c.version is distinct from p_version then raise exception 'comercio_desatualizado'; end if;
 if c.service_storage is not null then
  select * into d from public.codex_storages where id=c.service_storage;
  perform public.codex_storage_delete(p_campaign,d.id,d.version);
 else delete from private_ficha.comercios where id=c.id; end if;
end $$;

revoke all on function public.codex_commercial_v2_capability(),public.codex_comercio_preparar(uuid,uuid),public.codex_commercial_import(uuid,uuid,int,jsonb,jsonb,jsonb,text[]),public.codex_comercio_unlimited(uuid,uuid,uuid,boolean),public.codex_storage_delete(uuid,uuid,int),public.codex_comercio_delete(uuid,uuid,int) from public,anon;
grant execute on function public.codex_commercial_v2_capability(),public.codex_comercio_preparar(uuid,uuid),public.codex_commercial_import(uuid,uuid,int,jsonb,jsonb,jsonb,text[]),public.codex_comercio_unlimited(uuid,uuid,uuid,boolean),public.codex_storage_delete(uuid,uuid,int),public.codex_comercio_delete(uuid,uuid,int) to authenticated;
create or replace function private_ficha.origens_comerciais(p_campaign uuid,p_comercio uuid)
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
    and (exists (select 1 from vinculos v where v.id in (d.location_id,d.note_id))
      or exists (select 1 from private_ficha.comercios c where id=p_comercio and c.origem_preservada=d.id) or exists(select 1 from private_ficha.comercio_origens x where x.comercio=p_comercio and x.storage=d.id))
union all select s.id,s.name,s.items from public.codex_storages s join private_ficha.comercios c on c.service_storage=s.id where c.id=p_comercio and c.campaign_id=p_campaign
$$;

create or replace function public.codex_comercio_inventarios(p_campaign uuid,p_comercio uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  perform private_ficha.mestre(p_campaign);
  if not exists (select 1 from private_ficha.comercios c where c.id=p_comercio and c.campaign_id=p_campaign) then
    raise exception 'comercio_indisponivel';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', o.id,'nome',o.nome,'itens',(
      select coalesce(jsonb_agg(jsonb_build_object('exemplar',i,'oferta',a.id,'unlimited',a.unlimited,'valor',a.valor,'moeda',a.moeda)), '[]'::jsonb)
      from jsonb_array_elements(o.itens) i
      left join private_ficha.comercio_ofertas a on a.comercio=p_comercio and a.origem=o.id and a.exemplar=i->>'id'
    )) order by o.nome,o.id) from (select * from private_ficha.origens_comerciais(p_campaign,p_comercio)
      union all select d.id,d.name,d.items from public.codex_storages d where d.campaign_id=p_campaign and d.kind in ('deposito','inventario_local') and not exists(select 1 from private_ficha.origens_comerciais(p_campaign,p_comercio) atual where atual.id=d.id)) o
  ),'[]'::jsonb);
end $$;

create function private_ficha.entrega_ilimitada(p_campaign uuid,p_from uuid,p_to uuid,p_item text,p_quantity int,p_operation uuid) returns void
language plpgsql security definer set search_path='' as $$
declare de jsonb; para jsonb; i jsonb; saida jsonb;
begin
 perform private_ficha.mestre(p_campaign);
 de:=private_ficha.guardador(p_campaign,p_from);para:=private_ficha.guardador(p_campaign,p_to);
 select e into i from jsonb_array_elements(de->'items') e where e->>'id'=p_item;
 if i is null or not exists(select 1 from private_ficha.commercial_common_items c where c.item_id=i->>'itemId') or i ?| array['proprio','objectId','baseItemId','raridade','efeitos','gasto','sintonia'] then raise exception 'ilimitado_somente_mundano'; end if;
 saida:=i||jsonb_build_object('id',gen_random_uuid()::text,'quantity',p_quantity,'equipped',false,'origin','acquired');
 perform private_ficha.guardar(p_to,para->>'tipo',(para->'items')||jsonb_build_array(saida),para->'coins',p_operation,'Comprou {item}',i->>'itemId');
end $$;
revoke all on function private_ficha.entrega_ilimitada(uuid,uuid,uuid,text,int,uuid) from public,anon,authenticated;


create or replace function public.codex_comercio_vender(p_campaign uuid,p_comercio uuid,p_version int,p_destino uuid,p_linhas jsonb,p_pagar boolean,p_operation uuid)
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
    if a.unlimited and (not p_pagar or l.valor is null or l.valor<=0) then raise exception 'ilimitado_exige_venda'; end if;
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
    if a.unlimited then perform private_ficha.entrega_ilimitada(p_campaign,a.origem,p_destino,a.exemplar,l.quantidade,md5(p_operation::text||':item:'||n)::uuid);
    else
    perform public.codex_trade(p_campaign,a.origem,p_destino,a.exemplar,l.quantidade,null,md5(p_operation::text||':item:'||n)::uuid);
    end if;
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
      debito:=private_ficha.pagar_na_campanha(p_campaign,debito,m.value::bigint,m.key);
      credito:=public.codex_npc_coins(credito,jsonb_build_object(m.key,m.value::bigint));
    end loop;
    perform private_ficha.guardar(p_destino,comprador->>'tipo',comprador->'items',debito,md5(p_operation::text||':debito')::uuid,null,null);
    perform private_ficha.guardar(c.financeiro,vendedor->>'tipo',vendedor->'items',credito,md5(p_operation::text||':credito')::uuid,null,null);
  end if;
end $$;

create or replace function public.codex_service_charge(p_campaign uuid,p_storage uuid,p_version int,p_service text,p_price jsonb,p_lines jsonb,p_operation uuid) returns void
language plpgsql security definer set search_path='' as $$
declare d public.codex_storages; l jsonb; g jsonb; titular uuid; alvo uuid; travar uuid; total bigint:=0; valor bigint; moeda text; ids uuid[]:='{}';
begin
 perform private_ficha.mestre(p_campaign);
 if p_operation is null or jsonb_typeof(p_lines) is distinct from 'array' or jsonb_array_length(p_lines) not between 1 and 60
  or jsonb_typeof(p_price) is distinct from 'object' or jsonb_typeof(p_price->'v') is distinct from 'number' or coalesce(p_price->>'v','') !~ '^[0-9]{1,9}$'
  or coalesce(p_price->>'u','') not in ('cp','sp','ep','gp','pp') then raise exception 'operacao_invalida'; end if;
 insert into public.codex_trades(operation,campaign_id) values(p_operation,p_campaign) on conflict do nothing;
 if not found then return; end if;
 select * into d from public.codex_storages where id=p_storage and campaign_id=p_campaign for update;
 if not found or d.kind<>'estoque' or d.version is distinct from p_version then raise exception 'conflito_de_versao'; end if;
 if not exists(select 1 from jsonb_array_elements(d.services) s where s->>'id'=p_service) then raise exception 'servico_indisponivel'; end if;
 titular:=coalesce((select c.financeiro from private_ficha.comercios c where c.service_storage=d.id),d.note_id,d.id); moeda:=p_price->>'u';
 for l in select * from jsonb_array_elements(p_lines) loop
  alvo:=(l->>'character')::uuid;
  if alvo is null or alvo=titular or alvo=any(ids) or jsonb_typeof(l->'quantity') is distinct from 'number'
   or coalesce(l->>'quantity','') !~ '^[1-9][0-9]{0,3}$'
   or not exists(select 1 from public.character_sheets s where s.character_id=alvo and s.campaign_id=p_campaign) then raise exception 'destino_invalido'; end if;
  ids:=ids||alvo;
 end loop;
 for travar in select distinct x from unnest(ids||titular) x order by x loop perform private_ficha.guardador(p_campaign,travar); end loop;
 for l in select * from jsonb_array_elements(p_lines) loop
  alvo:=(l->>'character')::uuid; valor:=(p_price->>'v')::bigint*(l->>'quantity')::bigint;
  g:=private_ficha.guardador(p_campaign,alvo);
  perform private_ficha.guardar(alvo,g->>'tipo',g->'items',private_ficha.pagar_na_campanha(p_campaign,g->'coins',valor,moeda),md5(p_operation::text||alvo::text)::uuid,'Serviço: '||left((select s->>'name' from jsonb_array_elements(d.services) s where s->>'id'=p_service),120),null);
  total:=total+valor;
 end loop;
 g:=private_ficha.guardador(p_campaign,titular);
 perform private_ficha.guardar(titular,g->>'tipo',g->'items',public.codex_npc_coins(g->'coins',jsonb_build_object(moeda,total)),md5(p_operation::text||':credito')::uuid,null,null);
 update public.codex_storages set version=version+1,updated_at=now() where id=d.id;
end $$;
create or replace function public.codex_trade(p_campaign uuid,p_from uuid,p_to uuid,p_item text,p_quantity int,p_price jsonb,p_operation uuid) returns void
language plpgsql security definer set search_path='' as $$
declare infinito boolean:=false; de jsonb; para jsonb; item jsonb; tem int; saida jsonb; itens_de jsonb; itens_para jsonb; total bigint:=0; moeda text; pagador uuid; recebedor uuid; c jsonb; r jsonb; nomes text;
begin
 perform private_ficha.mestre(p_campaign);
 if p_operation is null or p_from is null or p_to is null or p_from=p_to or p_item is null or p_quantity is null or p_quantity<1 then raise exception 'operacao_invalida' using errcode='23514'; end if;
 insert into public.codex_trades(operation,campaign_id) values(p_operation,p_campaign) on conflict do nothing;
 if not found then return; end if;   -- resposta perdida: já foi feita
 -- travas sempre na mesma ordem
 if p_from<p_to then de:=private_ficha.guardador(p_campaign,p_from); para:=private_ficha.guardador(p_campaign,p_to);
 else para:=private_ficha.guardador(p_campaign,p_to); de:=private_ficha.guardador(p_campaign,p_from); end if;
 select e into item from jsonb_array_elements(de->'items') e where e->>'id'=p_item;
 infinito:=exists(select 1 from public.codex_storages d where d.id=p_from and d.campaign_id=p_campaign and d.kind='estoque' and p_item=any(d.unlimited));
 if infinito and (p_price is null or coalesce(p_price->>'v','0') !~ '^[1-9][0-9]{0,8}$') then raise exception 'ilimitado_exige_venda'; end if;
 if infinito and p_quantity>9999 then raise exception 'quantidade_invalida'; end if;
 tem:=(item->>'quantity')::int;
 if item is null or (not infinito and tem<p_quantity) then raise exception 'quantidade_insuficiente'; end if;
 if p_price is not null then
  if jsonb_typeof(p_price->'v') is distinct from 'number' or (p_price->>'v') !~ '^[0-9]{1,9}$' or coalesce(p_price->>'u','') not in ('cp','sp','ep','gp','pp') then raise exception 'preco_invalido'; end if;
  total:=(p_price->>'v')::bigint*p_quantity; moeda:=p_price->>'u';
 end if;
 pagador:=(para->>'dono')::uuid; recebedor:=(de->>'dono')::uuid;
 if total>0 and pagador=recebedor then raise exception 'operacao_invalida' using errcode='23514'; end if;

 itens_de:=coalesce((select jsonb_agg(case when e->>'id'=p_item then e||jsonb_build_object('quantity',tem-p_quantity) else e end order by n)
   from jsonb_array_elements(de->'items') with ordinality t(e,n) where not (e->>'id'=p_item and tem=p_quantity)),'[]'::jsonb);
 if infinito then itens_de:=de->'items'; end if;
 -- o exemplar continua o mesmo (aparência, base, identificação e nome próprio); uma parte da pilha ganha outro id
 saida:=(select jsonb_object_agg(k.key,k.value) from jsonb_each(item) k where ((k.key in ('id','itemId','customName','objectId','baseItemId','imageId','proprio','sintonia','raridade','efeitos') or (k.key='gasto' and p_quantity=tem))) or (k.key='description' and (para->>'tipo'<>'ficha' or item ? 'proprio' or item->>'description' like E'\u2063%')))
   ||jsonb_build_object('quantity',p_quantity,'equipped',false,'origin','acquired');
 if infinito or p_quantity<tem or exists(select 1 from jsonb_array_elements(para->'items') e where e->>'id'=p_item) then saida:=saida||jsonb_build_object('id',gen_random_uuid()::text); end if;
 itens_para:=(para->'items')||jsonb_build_array(saida);

 nomes:=case when total>0 then ' por '||total||' '||(case moeda when 'cp' then 'pc' when 'sp' then 'pp' when 'ep' then 'pe' when 'gp' then 'po' else 'pl' end) else '' end;
 perform private_ficha.guardar(p_from,de->>'tipo',itens_de,
   case when total>0 and recebedor=p_from then public.codex_npc_coins(de->'coins',jsonb_build_object(moeda,total)) else de->'coins' end,
   p_operation,case when total>0 then 'Vendeu '||p_quantity||'× {item}'||nomes else 'Entregou '||p_quantity||'× {item}' end,item->>'itemId');
 perform private_ficha.guardar(p_to,para->>'tipo',itens_para,
   case when total>0 and pagador=p_to then private_ficha.pagar_na_campanha(p_campaign,para->'coins',total,moeda) else para->'coins' end,
   p_operation,case when total>0 then 'Comprou '||p_quantity||'× {item}'||nomes else 'Recebeu '||p_quantity||'× {item}' end,item->>'itemId');
 -- quando o item está num depósito, o dinheiro é o da pessoa dona dele (ou do próprio depósito, sem dono)
 if total>0 then
  if recebedor<>p_from then
   r:=private_ficha.guardador(p_campaign,recebedor);
   perform private_ficha.guardar(recebedor,r->>'tipo',r->'items',public.codex_npc_coins(r->'coins',jsonb_build_object(moeda,total)),gen_random_uuid(),null,null);
  end if;
  if pagador<>p_to then
   c:=private_ficha.guardador(p_campaign,pagador);
   perform private_ficha.guardar(pagador,c->>'tipo',c->'items',private_ficha.pagar_na_campanha(p_campaign,c->'coins',total,moeda),gen_random_uuid(),null,null);
  end if;
 end if;
end $$;


-- Denominações: campanhas.enabled_coins é a única configuração. Saldos antigos inalterados são permitidos; mutações não.
create function private_ficha.moedas_documento(doc jsonb,caminho text default '') returns jsonb
language plpgsql immutable set search_path='' as $$
declare saida jsonb:='{}'; k text; v jsonb; e jsonb; n bigint;
begin
 if jsonb_typeof(doc)='object' then
  if caminho like '%/coins' or caminho like '%/currency' then
   for k,v in select key,value from jsonb_each(doc) loop if k=any(array['cp','sp','ep','gp','pp']) and jsonb_typeof(v)='number' then saida:=saida||jsonb_build_object(caminho||'@'||k,v); end if;end loop;
  end if;
  if doc->>'moeda'=any(array['cp','sp','ep','gp','pp']) and jsonb_typeof(doc->'quantidade')='number' then saida:=saida||jsonb_build_object(caminho||'@'||(doc->>'moeda'),doc->'quantidade',caminho||'/coletada@'||(doc->>'moeda'),coalesce(doc->'coletada','0'::jsonb),caminho||'/distribuida@'||(doc->>'moeda'),coalesce(doc->'distribuida','0'::jsonb));end if;
  if (caminho like '%/prices/%' or caminho like '%/services/%/price') and doc->>'u'=any(array['cp','sp','ep','gp','pp']) and jsonb_typeof(doc->'v')='number' then saida:=saida||jsonb_build_object(caminho||'@'||(doc->>'u'),(doc->>'v')::numeric+1);end if;
  for k,v in select key,value from jsonb_each(doc) loop if jsonb_typeof(v) in ('array','object') then saida:=saida||private_ficha.moedas_documento(v,caminho||'/'||k);end if;end loop;
 elsif jsonb_typeof(doc)='array' then
  for e,n in select value,ordinality from jsonb_array_elements(doc) with ordinality loop saida:=saida||private_ficha.moedas_documento(e,caminho||'/'||coalesce(e->>'id',n::text));end loop;
 end if;
 return saida;
end $$;
revoke all on function private_ficha.moedas_documento(jsonb,text) from public,anon,authenticated;
create function private_ficha.validar_moedas_campanha() returns trigger language plpgsql security definer set search_path='' as $$
declare a jsonb; b jsonb; k text; permitidas text[];encontro jsonb;anterior jsonb;linha jsonb;fonte jsonb;p jsonb;
begin
 select enabled_coins into permitidas from public.campaigns where id=new.campaign_id;
 a:=private_ficha.moedas_documento(case when tg_op='INSERT' then '{}'::jsonb else to_jsonb(old) end);b:=private_ficha.moedas_documento(to_jsonb(new));
 -- Iniciar um encontro pode materializar uma moeda antiga sem movimentá-la. Só permite cópia exata da preparação ANTERIOR, com progresso zero.
 if tg_table_name='campaign_encounters' and tg_op='UPDATE' then
  for encontro in select value from jsonb_array_elements(coalesce(new.state->'encontros','[]')) loop
   select value into anterior from jsonb_array_elements(coalesce(old.state->'encontros','[]')) where value->>'id'=encontro->>'id';
   for linha in select value from jsonb_array_elements(coalesce(encontro#>'{atual,loot}','[]')) loop
    if linha->>'moeda' is not null and not(linha->>'moeda'=any(permitidas)) and coalesce((linha->>'coletada')::int,0)=0 and coalesce((linha->>'distribuida')::int,0)=0 then
     fonte:='[]';
     if linha#>>'{origem,tipo}'='criatura' then
      select value into p from jsonb_array_elements(coalesce(anterior->'participantes','[]')) where value->>'id'=split_part(linha#>>'{origem,criaturaId}','#',1);
      fonte:=coalesce(p#>array['individuais',split_part(linha#>>'{origem,criaturaId}','#',2),'loot'],p->'loot','[]');
     elsif linha#>>'{origem,tipo}'='recipiente' then
      select coalesce(value->'itens','[]') into fonte from jsonb_array_elements(coalesce(anterior->'recipientes','[]')) where value->>'id'=linha#>>'{origem,recipienteId}';
     else fonte:=coalesce(anterior->'recompensas','[]');end if;
     k:='/state/encontros/'||(encontro->>'id')||'/atual/loot/'||(linha->>'id')||'@'||(linha->>'moeda');
     if not(a ? k) and exists(select 1 from jsonb_array_elements(coalesce(fonte,'[]')) i where i->>'id'=linha->>'lootId' and i->>'moeda'=linha->>'moeda' and i->'quantidade'=linha->'quantidade') then b:=b-k;end if;
    end if;
   end loop;
  end loop;
 end if;
 for k in select key from jsonb_each(a||b) loop
  if not(right(k,2)=any(permitidas)) and coalesce((a->>k)::numeric,0)<>coalesce((b->>k)::numeric,0) then raise exception 'moeda_desabilitada' using errcode='23514';end if;
 end loop;
 return new;
end $$;
revoke all on function private_ficha.validar_moedas_campanha() from public,anon,authenticated;
create trigger moedas_campanha before insert or update on public.character_sheets for each row execute function private_ficha.validar_moedas_campanha();
create trigger moedas_campanha before insert or update on public.codex_npc_inventory for each row execute function private_ficha.validar_moedas_campanha();
create trigger moedas_campanha before insert or update on public.codex_storages for each row execute function private_ficha.validar_moedas_campanha();
create trigger moedas_campanha before insert or update on public.campaign_encounters for each row execute function private_ficha.validar_moedas_campanha();
create trigger moedas_campanha before insert or update on public.campaign_combats for each row execute function private_ficha.validar_moedas_campanha();
create function private_ficha.pagar_na_campanha(p_campaign uuid,p_coins jsonb,p_valor bigint,p_moeda text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare ativas text[];taxas jsonb:='{"cp":1,"sp":10,"ep":50,"gp":100,"pp":1000}';total bigint:=0;k text;saida jsonb:=p_coins;
begin
 select enabled_coins into ativas from public.campaigns where id=p_campaign;
 if not(p_moeda=any(ativas))then raise exception 'moeda_desabilitada';end if;
 if coalesce((p_coins->>p_moeda)::bigint,0)>=p_valor then return p_coins||jsonb_build_object(p_moeda,coalesce((p_coins->>p_moeda)::bigint,0)-p_valor);end if;
 foreach k in array ativas loop total:=total+coalesce((p_coins->>k)::bigint,0)*(taxas->>k)::bigint;saida:=saida||jsonb_build_object(k,0);end loop;
 total:=total-p_valor*(taxas->>p_moeda)::bigint;if total<0 then raise exception 'moedas_insuficientes';end if;
 foreach k in array array['pp','gp','ep','sp','cp'] loop if k=any(ativas) then saida:=saida||jsonb_build_object(k,total/(taxas->>k)::bigint);total:=total%(taxas->>k)::bigint;end if;end loop;
 if total<>0 then raise exception 'troco_indisponivel';end if;return saida;
end $$;
revoke all on function private_ficha.pagar_na_campanha(uuid,jsonb,bigint,text) from public,anon,authenticated;

-- Ofertas antigas guardam preços em colunas, fora dos documentos JSON.
create function private_ficha.validar_moeda_oferta() returns trigger language plpgsql security definer set search_path='' as $$
declare ativas text[];
begin
 select c.enabled_coins into ativas from public.campaigns c join private_ficha.comercios co on co.campaign_id=c.id where co.id=new.comercio;
 if new.moeda is not null and not(new.moeda=any(ativas)) and (tg_op='INSERT' or new.moeda is distinct from old.moeda or new.valor is distinct from old.valor) then raise exception 'moeda_desabilitada' using errcode='23514';end if;
 return new;
end $$;
revoke all on function private_ficha.validar_moeda_oferta() from public,anon,authenticated;
create trigger moeda_campanha before insert or update on private_ficha.comercio_ofertas for each row execute function private_ficha.validar_moeda_oferta();

create or replace function public.codex_comercio_ofertar(p_campaign uuid,p_comercio uuid,p_version int,p_linhas jsonb)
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
      if exists(select 1 from public.codex_storages d where d.id=l.origem and d.campaign_id=p_campaign and d.kind in ('deposito','inventario_local')) then
        insert into private_ficha.comercio_origens(comercio,storage) values(p_comercio,l.origem) on conflict do nothing;
      end if;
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

-- Mesmas funções atuais (0054/0047); ampliam somente o vocabulário de moeda, protegido pelos triggers acima.
create or replace function public.codex_loot_deliver(p_campaign uuid,p_encounter text,p_line text,p_target uuid,p_quantity int,p_mask jsonb,p_operation uuid,p_encounter_version bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare enc public.campaign_encounters; c public.campaign_codex; s public.character_sheets; v public.codex_npc_inventory;
 posicao int; indice int; linha jsonb; ficha boolean; feito boolean; total int; dado int; moeda text; saido jsonb; item_id text; novos jsonb:='[]'::jsonb; base_item jsonb; d jsonb; unidades int;
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 if p_operation is null or p_target is null or p_quantity is null or p_quantity not between 1 and 9999 then raise exception 'operacao_invalida' using errcode='23514'; end if;
 select * into enc from public.campaign_encounters e where e.campaign_id=p_campaign for update;
 if not found then raise exception 'encontro_indisponivel' using errcode='P0002'; end if;
 select t.n-1 into posicao from jsonb_array_elements(enc.state->'encontros') with ordinality t(e,n) where t.e->>'id'=p_encounter;
 if posicao is null then raise exception 'encontro_indisponivel' using errcode='P0002'; end if;
 select t.n-1,t.l into indice,linha from jsonb_array_elements(coalesce(enc.state->'encontros'->posicao->'atual'->'loot','[]'::jsonb)) with ordinality t(l,n) where t.l->>'id'=p_line;
 if linha is null then raise exception 'loot_indisponivel' using errcode='P0002'; end if;
 select * into s from public.character_sheets x where x.character_id=p_target and x.campaign_id=p_campaign for update;
 ficha:=found;
 if ficha then feito:=p_operation::text=any(s.operacoes);
 else v:=public.codex_npc_inventory_row(p_campaign,p_target); feito:=p_operation::text=any(v.operations); end if;
 if feito then return jsonb_build_object('encounterVersion',enc.version); end if;   -- resposta perdida ou página recarregada
 -- 0047 (depois da repetição segura): o tesouro com CD só sai se algum resultado registrado da criatura alcançou a CD (o cliente também confere; aqui o servidor garante).
 if linha->>'cd' is not null and linha#>>'{origem,tipo}'='criatura' and not exists(
   select 1 from jsonb_array_elements(coalesce(enc.state->'encontros'->posicao->'atual'->'criaturas','[]'::jsonb)) cr,
     jsonb_array_elements_text(coalesce(cr->'resultadosObtencao','[]'::jsonb)) res
   where cr->>'id'=linha#>>'{origem,criaturaId}' and res::numeric>=(linha->>'cd')::numeric) then
  raise exception 'loot_nao_obtido' using errcode='23514';
 end if;
 total:=(linha->>'quantidade')::int; dado:=coalesce((linha->>'distribuida')::int,0);
 if dado>=total then raise exception 'loot_ja_distribuido'; end if;
 if p_quantity>total-dado then raise exception 'quantidade_insuficiente'; end if;
 if enc.version is distinct from p_encounter_version then raise exception 'conflito_de_encontro'; end if;
 moeda:=linha->>'moeda';
 if linha->>'descobertaId' is not null then
  select * into c from public.campaign_codex where id=(linha->>'descobertaId')::uuid and campaign_id=p_campaign and category='discovery' and deleted_at is null;
  if c.id is null or c.object_definition_id is null then raise exception 'objeto_inexistente' using errcode='P0002'; end if;
  if p_quantity<>1 then raise exception 'quantidade_insuficiente'; end if;
  if exists(select 1 from private_ficha.objeto_onde(p_campaign,coalesce(c.object_instance,''),c.object_definition_id) h where h.holder<>p_target) then raise exception 'objeto_com_outro_dono'; end if;
  perform public.codex_object_give(p_campaign,c.id,p_target,p_mask,p_operation);
 elsif moeda is not null then
  if moeda not in ('cp','sp','ep','gp','pp') then raise exception 'moedas_invalidas'; end if;
  if ficha then
   d:=jsonb_set(s.draft,'{currency}',coalesce(s.draft->'currency','{}'::jsonb)||jsonb_build_object(moeda,coalesce((s.draft#>>array['currency',moeda])::int,0)+p_quantity));
   perform private_ficha.gravar(p_target,d,p_operation,'transferencia');
  else
   update public.codex_npc_inventory set coins=coins||jsonb_build_object(moeda,coalesce((coins->>moeda)::int,0)+p_quantity) where note_id=p_target;
   perform public.codex_npc_inventory_done(p_target,p_operation);
  end if;
 else
  -- o que foi coletado de um NPC continua sendo o mesmo item: aparência, base e nome próprio vêm junto
  select sl.item into saido from private_ficha.objetos_soltos sl where sl.campaign_id=p_campaign and sl.object_instance='premio:'||(linha->>'lootId');
  item_id:=coalesce(saido->>'itemId',linha->>'itemId','item-personalizado');
  if item_id !~ '^[a-z0-9]+([.-][a-z0-9]+)*$' or length(item_id)>200 then raise exception 'operacao_invalida' using errcode='23514'; end if;
  base_item:=jsonb_strip_nulls(jsonb_build_object('equipped',false,'origin','acquired','sintonia',coalesce(case when jsonb_typeof(p_mask->'sintonia')='boolean' then p_mask->'sintonia' end,saido->'sintonia'),
    'raridade',coalesce(case when p_mask->>'raridade' in ('common','uncommon','rare','very-rare','legendary','artifact') then p_mask->>'raridade' end,saido->>'raridade'),'efeitos',coalesce(nullif(left(p_mask->>'efeitos',10000),''),saido->>'efeitos'),'baseItemId',coalesce(p_mask->>'baseItemId',saido->>'baseItemId'),'imageId',case when coalesce(p_mask->>'imageId',saido->>'imageId') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' and exists(select 1 from public.campaign_image_gallery g where g.id=coalesce(p_mask->>'imageId',saido->>'imageId')::uuid and g.campaign_id=p_campaign and g.tipo='Item') then coalesce(p_mask->>'imageId',saido->>'imageId') end,
    'customName',coalesce(saido->>'customName',nullif(left(btrim(linha->>'apelido'),120),''),case when saido is null and linha->>'itemId' is null then left(linha->>'nome',120) end),
    'proprio',saido->'proprio','description',case when saido ? 'proprio' or saido->>'description' like E'\u2063%' then saido->>'description' when saido is null and linha->>'description' like E'\u2063%' then left(linha->>'descricao',500) end));   -- 0053
  if p_mask->>'baseItemId' is not null and (p_mask->>'baseItemId') !~ '^[a-z0-9]+([.-][a-z0-9]+)*$' then raise exception 'operacao_invalida' using errcode='23514'; end if;
  if p_mask is not null and coalesce(p_mask->>'identificado','')<>'true' and item_id not like 'unid-%' and item_id<>'item-personalizado' then
   if p_quantity>20 then raise exception 'operacao_invalida' using errcode='23514'; end if;
   for unidades in 1..p_quantity loop
    novos:=novos||jsonb_build_array(base_item||jsonb_build_object('id',gen_random_uuid()::text,'itemId',private_ficha.mascarar(p_campaign,item_id,p_mask-'baseItemId'-'identificado'-'imageId'),'quantity',1));
   end loop;
  else
   novos:=jsonb_build_array(base_item||jsonb_build_object('id',gen_random_uuid()::text,'itemId',item_id,'quantity',p_quantity));
  end if;
  if ficha then
   d:=jsonb_set(s.draft,'{inventory}',private_ficha.lista(s.draft->'inventory')||novos);
   perform private_ficha.gravar(p_target,private_ficha.com_movimento(d,'Recebeu '||p_quantity||'× {item} do loot',novos->0->>'itemId'),p_operation,'transferencia');
  else
   update public.codex_npc_inventory set items=items||novos where note_id=p_target;
   perform public.codex_npc_inventory_done(p_target,p_operation);
  end if;
 end if;
 update public.campaign_encounters set state=jsonb_set(enc.state,array['encontros',posicao::text,'atual','loot',indice::text],
   linha||jsonb_build_object('encontrado',true,'coletada',greatest(coalesce((linha->>'coletada')::int,0),dado+p_quantity),'distribuida',dado+p_quantity,
     'entregue',coalesce((linha->>'entregue')::int,0)+p_quantity),false),version=enc.version+1 where campaign_id=p_campaign;
 return jsonb_build_object('encounterVersion',enc.version+1);
end $$;
create or replace function public.codex_encounter_distribute(p_campaign uuid, p_encounter text, p_entries jsonb, p_version bigint, p_batch uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  enc public.campaign_encounters;
  recipiente public.codex_storages;
  e jsonb;
  item jsonb;
  encontro jsonb;
  historico jsonb;
  linha jsonb;
  pos text;
  caminho text[];
  lote_caminho text[];
  destino uuid;
  operacao uuid;
  quantidade int;
  moeda text;
  retirada uuid;
  recompensas jsonb;
begin
  if auth.uid() is null or not public.is_master(p_campaign) then
    raise exception 'sem_permissao' using errcode='42501';
  end if;
  if p_batch is null or p_version is null or coalesce(p_encounter,'')='' or jsonb_typeof(p_entries) is distinct from 'array' then
    raise exception 'operacao_invalida' using errcode='23514';
  end if;
  if jsonb_array_length(p_entries) not between 1 and 120 or (
    select count(distinct x->>'operation') from jsonb_array_elements(p_entries) x
  ) <> jsonb_array_length(p_entries) then
    raise exception 'operacao_invalida' using errcode='23514';
  end if;

  select * into enc from public.campaign_encounters where campaign_id=p_campaign for update;
  select (t.n-1)::text,t.e into pos,encontro
    from jsonb_array_elements(enc.state->'encontros') with ordinality t(e,n) where t.e->>'id'=p_encounter;
  if pos is null or jsonb_typeof(encontro->'atual') is distinct from 'object' then
    raise exception 'encontro_indisponivel' using errcode='P0002';
  end if;
  caminho:=array['encontros',pos,'atual','loot'];
  lote_caminho:=array['encontros',pos,'atual','distribuicoes'];
  historico:=coalesce(enc.state#>lote_caminho,'[]'::jsonb);
  if historico ? p_batch::text then return jsonb_build_object('encounterVersion',enc.version); end if;
  if enc.version is distinct from p_version then raise exception 'conflito_de_encontro'; end if;

  for e in select value from jsonb_array_elements(p_entries) loop
    destino:=(e->>'target')::uuid;
    operacao:=(e->>'operation')::uuid;
    quantidade:=(e->>'quantity')::int;
    if destino is null or operacao is null or quantidade is null or quantidade not between 1 and 9999 then
      raise exception 'operacao_invalida' using errcode='23514';
    end if;
    if not (e ? 'storage') then
      perform public.codex_loot_deliver(p_campaign,p_encounter,e->>'line',destino,quantidade,
        case when jsonb_typeof(e->'mask')='object' then e->'mask' end,operacao,enc.version);
    else
      select * into recipiente from public.codex_storages
        where id=(e->>'storage')::uuid and campaign_id=p_campaign and kind in ('deposito','inventario_local');
      if recipiente.id is null or not coalesce(encontro->'armazenamentos' ? recipiente.id::text,false) then
        raise exception 'deposito_indisponivel' using errcode='P0002';
      end if;
      moeda:=e->>'coin';
      if (e->>'item' is null) = (moeda is null) or (moeda is not null and moeda not in ('cp','sp','ep','gp','pp')) then
        raise exception 'operacao_invalida' using errcode='23514';
      end if;
      item:=null;
      if moeda is null then
        select x into item from jsonb_array_elements(recipiente.items) x where x->>'id'=e->>'item';
        if item is null then raise exception 'quantidade_insuficiente'; end if;
        perform public.codex_trade(p_campaign,recipiente.id,destino,e->>'item',quantidade,null,operacao);
      else
        retirada:=gen_random_uuid();
        -- A retirada reutiliza a trava do armazenamento. Remove-se o prêmio temporário da configuração
        -- original antes de registrar a mesma quantidade na linha atual e entregá-la ao destinatário.
        perform public.codex_storage_loot_collect(p_campaign,recipiente.id,null,moeda,quantidade,retirada,p_encounter,enc.version,moeda);
        select * into enc from public.campaign_encounters where campaign_id=p_campaign;
        recompensas:=enc.state#>array['encontros',pos,'recompensas'];
        select coalesce(jsonb_agg(r.value order by r.n),'[]'::jsonb) into recompensas
          from jsonb_array_elements(recompensas) with ordinality r(value,n) where r.value->>'id'<>retirada::text;
        enc.state:=jsonb_set(enc.state,array['encontros',pos,'recompensas'],recompensas,false);
        if not (encontro ? 'recompensas') then enc.state:=enc.state #- array['encontros',pos,'recompensas']; end if;
      end if;
      linha:=jsonb_strip_nulls(jsonb_build_object(
        'id','s:'||recipiente.id::text||'|'||operacao::text,'lootId',operacao::text,
        'origem',jsonb_build_object('tipo','recompensa','armazenamentoId',recipiente.id,'nome',recipiente.name),
        'nome',left(coalesce(nullif(btrim(e->>'name'),''),item->>'customName',item->>'itemId',moeda),80),
        'itemId',item->>'itemId','baseItemId',item->>'baseItemId','imageId',item->>'imageId','moeda',moeda,
        'quantidade',quantidade,'encontrado',true,'coletada',quantidade,
        'distribuida',case when moeda is null then quantidade else 0 end,
        'entregue',case when moeda is null then quantidade end
      ));
      enc.state:=jsonb_set(enc.state,caminho,coalesce(enc.state#>caminho,'[]'::jsonb)||jsonb_build_array(linha),true);
      update public.campaign_encounters set state=enc.state,version=version+1 where campaign_id=p_campaign;
      if moeda is not null then
        perform public.codex_loot_deliver(p_campaign,p_encounter,linha->>'id',destino,quantidade,null,operacao,enc.version+1);
      end if;
    end if;
    select * into enc from public.campaign_encounters where campaign_id=p_campaign;
  end loop;
  update public.campaign_encounters
    set state=jsonb_set(enc.state,lote_caminho,historico||to_jsonb(p_batch::text),true), version=version+1
    where campaign_id=p_campaign returning version into enc.version;
  return jsonb_build_object('encounterVersion',enc.version);
end $$;

-- Coleta mantém as denominações originais; os mesmos guards impedem moeda desabilitada.
create or replace function public.codex_storage_loot_collect(p_campaign uuid,p_storage uuid,p_item text,p_coin text,p_quantity int,p_operation uuid,p_encounter text,p_encounter_version bigint,p_name text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.codex_storages; enc public.campaign_encounters; posicao int; item jsonb; tem int; nome text; premio jsonb; lista jsonb; itens jsonb; moedas jsonb;
begin
 perform private_ficha.mestre(p_campaign);
 if p_operation is null or p_quantity is null or p_quantity not between 1 and 9999 or (p_item is null)=(p_coin is null) or coalesce(p_encounter,'')='' or (p_coin is not null and p_coin not in ('cp','sp','ep','gp','pp')) then raise exception 'operacao_invalida' using errcode='23514'; end if;
 select * into enc from public.campaign_encounters e where e.campaign_id=p_campaign for update;
 if not found then raise exception 'encontro_indisponivel' using errcode='P0002'; end if;
 select * into r from public.codex_storages where id=p_storage and campaign_id=p_campaign for update;
 if not found then raise exception 'deposito_indisponivel' using errcode='P0002'; end if;
 -- repetição (resposta perdida): a primeira execução gravou as duas coisas juntas; nada muda agora
 insert into public.codex_trades(operation,campaign_id) values(p_operation,p_campaign) on conflict do nothing;
 if not found then return jsonb_build_object('items',r.items,'coins',r.coins,'version',r.version,'encounterVersion',enc.version); end if;
 if enc.version is distinct from p_encounter_version then raise exception 'conflito_de_encontro'; end if;
 select t.n-1 into posicao from jsonb_array_elements(enc.state->'encontros') with ordinality t(e,n) where t.e->>'id'=p_encounter;
 if posicao is null then raise exception 'encontro_indisponivel' using errcode='P0002'; end if;
 itens:=r.items; moedas:=r.coins;
 if p_item is not null then
  select e into item from jsonb_array_elements(r.items) e where e->>'id'=p_item;
  tem:=coalesce((item->>'quantity')::int,0);
  if item is null or tem<p_quantity then raise exception 'quantidade_insuficiente'; end if;
  itens:=coalesce((select jsonb_agg(case when e->>'id'=p_item then e||jsonb_build_object('quantity',tem-p_quantity) else e end order by n)
    from jsonb_array_elements(r.items) with ordinality t(e,n) where not (e->>'id'=p_item and tem=p_quantity)),'[]'::jsonb);
 else
  if coalesce((r.coins->>p_coin)::int,0)<p_quantity then raise exception 'moedas_insuficientes'; end if;
  moedas:=r.coins||jsonb_build_object(p_coin,(r.coins->>p_coin)::int-p_quantity);
 end if;
 update public.codex_storages set items=itens,coins=moedas,
   prices=coalesce((select jsonb_object_agg(p.key,p.value) from jsonb_each(r.prices) p where exists(select 1 from jsonb_array_elements(itens) i where i->>'id'=p.key)),'{}'::jsonb),
   version=r.version+1,updated_at=now() where id=p_storage;
 -- 0052: o item criado pelo jogador é guardado inteiro, para a entrega não perder o que só ele tem
 if item ? 'proprio' or item ? 'sintonia' or item ? 'raridade' or item ? 'efeitos' or item ? 'customName' or item->>'description' like E'\u2063%' then insert into private_ficha.objetos_soltos(campaign_id,object_instance,item) values(p_campaign,'premio:'||p_operation::text,item) on conflict do nothing; end if;
 nome:=left(btrim(coalesce(nullif(item->>'customName',''),nullif(btrim(coalesce(p_name,'')),''),item->>'itemId',p_coin)),80);
 premio:=jsonb_strip_nulls(jsonb_build_object('id',p_operation::text,'nome',nome,'quantidade',p_quantity,'itemId',item->>'itemId','moeda',p_coin,'descricao',left('Coletado de '||r.name,300)));
 lista:=coalesce(enc.state->'encontros'->posicao->'recompensas','[]'::jsonb)||jsonb_build_array(premio);
 update public.campaign_encounters set state=jsonb_set(enc.state,array['encontros',posicao::text,'recompensas'],lista,true),version=enc.version+1 where campaign_id=p_campaign;
 return jsonb_build_object('items',itens,'coins',moedas,'version',r.version+1,'encounterVersion',enc.version+1);
end $$;
create or replace function public.codex_npc_loot_collect(p_campaign uuid,p_note uuid,p_item text,p_coin text,p_quantity int,p_operation uuid,p_encounter text,p_encounter_version bigint,p_name text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.codex_npc_inventory; enc public.campaign_encounters; posicao int; item jsonb; nome text; npc text; premio jsonb; lista jsonb;
begin
 r:=public.codex_npc_inventory_row(p_campaign,p_note);
 if p_operation is null or p_quantity is null or p_quantity not between 1 and 9999 or (p_item is null)=(p_coin is null) or coalesce(p_encounter,'')='' then raise exception 'operacao_invalida' using errcode='23514'; end if;
 select * into enc from public.campaign_encounters e where e.campaign_id=p_campaign for update;
 if not found then raise exception 'encontro_indisponivel' using errcode='P0002'; end if;
 -- repetição (resposta perdida): a primeira execução gravou as duas coisas juntas; nada muda agora
 if p_operation::text=any(r.operations) then return public.codex_npc_inventory_result(p_note)||jsonb_build_object('encounterVersion',enc.version); end if;
 if enc.version is distinct from p_encounter_version then raise exception 'conflito_de_encontro'; end if;
 select t.n-1 into posicao from jsonb_array_elements(enc.state->'encontros') with ordinality t(e,n) where t.e->>'id'=p_encounter;
 if posicao is null then raise exception 'encontro_indisponivel' using errcode='P0002'; end if;
 if p_item is not null then
  select e into item from jsonb_array_elements(r.items) e where e->>'id'=p_item;
 end if;
 perform public.codex_npc_inventory_remove(p_note,r,p_item,p_coin,p_quantity);
 if item is not null then
  insert into private_ficha.objetos_soltos(campaign_id,object_instance,item) values(p_campaign,coalesce(item->>'objectId','premio:'||p_operation::text),item)
   on conflict (campaign_id,object_instance) do update set item=excluded.item;
 end if;
 nome:=left(btrim(coalesce(nullif(item->>'customName',''),nullif(btrim(coalesce(p_name,'')),''),item->>'itemId',p_coin)),80);
 -- a descrição acompanha o item até o jogador: só o nome autorizado
 select coalesce(public.codex_public_title(p_note),'um NPC') into npc;
 premio:=jsonb_strip_nulls(jsonb_build_object('id',p_operation::text,'nome',nome,'quantidade',p_quantity,'itemId',item->>'itemId',
   'moeda',case when p_coin in ('cp','sp','ep','gp','pp') then p_coin end,
   'descobertaId',(select x.id::text from public.campaign_codex x where x.campaign_id=p_campaign and x.object_instance=item->>'objectId' and x.deleted_at is null),'descricao',left('Coletado de '||npc,300)));
 lista:=coalesce(enc.state->'encontros'->posicao->'recompensas','[]'::jsonb)||jsonb_build_array(premio);
 update public.campaign_encounters set state=jsonb_set(enc.state,array['encontros',posicao::text,'recompensas'],lista,true),version=enc.version+1 where campaign_id=p_campaign;
 perform public.codex_npc_inventory_done(p_note,p_operation);
 return public.codex_npc_inventory_result(p_note)||jsonb_build_object('encounterVersion',enc.version+1);
end $$;
commit;
