-- Restaura a regra da 0064 sem alterar compras já realizadas.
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

drop function if exists public.codex_entrega_comercial_lote(uuid,uuid,uuid,int,jsonb,uuid,jsonb);
drop function if exists public.codex_entrega_comercial_capability();

create or replace function public.codex_commercial_import(p_campaign uuid,p_storage uuid,p_version int,p_items jsonb,p_prices jsonb,p_services jsonb,p_unlimited text[]) returns void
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
