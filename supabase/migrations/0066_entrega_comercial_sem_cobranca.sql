-- Remove a exigência de pagamento para mercadorias ilimitadas. Mantém RLS, grants, validação de mundanos e idempotência.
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
 if infinito and (item is null or not exists(select 1 from private_ficha.commercial_common_items x where x.item_id=item->>'itemId')
  or item ?| array['proprio','objectId','baseItemId','raridade','efeitos','gasto','sintonia']) then raise exception 'ilimitado_somente_mundano'; end if;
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

-- Uma única transação e um único identificador para todos os destinatários.
create function public.codex_entrega_comercial_lote(
  p_campaign uuid, p_comercio uuid, p_storage uuid, p_version int, p_linhas jsonb, p_operation uuid, p_pagamentos jsonb default '[]'::jsonb
) returns void language plpgsql security definer set search_path='' as $$
declare grupo record; linha jsonb; origem uuid; alvos uuid[]; financeiro uuid; conta jsonb; saldo jsonb; credito jsonb; parcela record; servicos_id uuid; servico jsonb; alimento text; estoque jsonb; ofertado private_ficha.comercio_ofertas; exemplar text; ilimitado boolean; unidades int;
begin
  perform private_ficha.mestre(p_campaign);
  if (p_comercio is null) = (p_storage is null) or p_operation is null
    or jsonb_typeof(p_linhas) is distinct from 'array' or jsonb_array_length(p_linhas) not between 1 and 60
    or jsonb_typeof(p_pagamentos) is distinct from 'array' or jsonb_array_length(p_pagamentos)>60 then
    raise exception 'operacao_invalida';
  end if;
  insert into public.codex_trades(operation,campaign_id) values(p_operation,p_campaign) on conflict do nothing;
  if not found then return; end if;
  if p_comercio is not null then
    select c.financeiro,c.service_storage into financeiro,servicos_id from private_ficha.comercios c where id=p_comercio and campaign_id=p_campaign and version=p_version for update;
    if not found then raise exception 'comercio_desatualizado'; end if;
    select coalesce(array_agg(distinct a.origem),'{}') into alvos
    from private_ficha.comercio_ofertas a join jsonb_array_elements(p_linhas) x
      on a.id::text=x->>'item'
    where a.comercio=p_comercio and coalesce(x->>'tipo','produto') in ('produto','consumo');
  else
    select coalesce(d.note_id,d.id),d.id into financeiro,servicos_id from public.codex_storages d where id=p_storage and campaign_id=p_campaign and version=p_version and kind='estoque' for update;
    if not found then raise exception 'conflito_de_versao'; end if;
    alvos:=array[p_storage];
  end if;
  for linha in select value from jsonb_array_elements(p_linhas) loop
    if jsonb_typeof(linha->'quantidade') is distinct from 'number'
      or coalesce(linha->>'quantidade','') !~ '^[1-9][0-9]{0,3}$'
      or not exists(select 1 from public.character_sheets s where s.character_id=(linha->>'destino')::uuid and s.campaign_id=p_campaign)
      or coalesce(linha->>'tipo','produto') not in ('produto','consumo','servico','levar')
      or nullif(btrim(linha->>'item'),'') is null then raise exception 'operacao_invalida'; end if;
    alvos:=coalesce(alvos,'{}')||(linha->>'destino')::uuid;
  end loop;
  if exists (select 1 from jsonb_array_elements(p_linhas) x group by x->>'destino',x->>'item',coalesce(x->>'tipo','produto') having count(*)>1)
    then raise exception 'linhas_repetidas'; end if;
  if jsonb_array_length(p_pagamentos)>0 then
    if financeiro is null or (p_comercio is not null and not exists (select 1 from private_ficha.origens_comerciais(p_campaign,p_comercio) o where o.id=financeiro))
      then raise exception 'saldo_comercial_invalido'; end if;
    alvos:=alvos||financeiro;
    for linha in select value from jsonb_array_elements(p_pagamentos) loop
      if jsonb_typeof(linha->'valor') is distinct from 'number'
        or coalesce(linha->>'valor','') !~ '^[1-9][0-9]{0,11}$'
        or coalesce(linha->>'moeda','') not in ('cp','sp','ep','gp','pp')
        or (linha->>'pagador')::uuid=financeiro
        or not exists(select 1 from public.character_sheets s where s.character_id=(linha->>'pagador')::uuid and s.campaign_id=p_campaign)
        then raise exception 'pagamento_invalido'; end if;
      alvos:=alvos||(linha->>'pagador')::uuid;
    end loop;
  end if;
  for origem in select distinct x from unnest(alvos) x order by x loop
    perform private_ficha.guardador(p_campaign,origem);
  end loop;
  for grupo in
    select (x->>'destino')::uuid as destino,
      jsonb_agg(jsonb_build_object('oferta',x->>'item','quantidade',x->'quantidade') order by x->>'item') as ofertas,
      jsonb_agg(jsonb_build_object('item',x->>'item','quantity',x->'quantidade') order by x->>'item') as estoque
    from jsonb_array_elements(p_linhas) x where coalesce(x->>'tipo','produto')='produto' group by (x->>'destino')::uuid order by 1
  loop
    if p_comercio is not null then
      perform public.codex_comercio_vender(p_campaign,p_comercio,p_version,grupo.destino,grupo.ofertas,false,md5(p_operation::text||grupo.destino::text)::uuid);
    else
      perform public.codex_trade_batch(p_campaign,p_storage,grupo.destino,grupo.estoque,false,md5(p_operation::text||grupo.destino::text)::uuid);
    end if;
  end loop;
  for linha in select value from jsonb_array_elements(p_linhas) where value->>'tipo' in ('servico','levar') loop
    select e into servico from public.codex_storages d cross join lateral jsonb_array_elements(d.services) e
    where d.id=servicos_id and d.campaign_id=p_campaign and e->>'id'=linha->>'item';
    if servico is null then raise exception 'servico_indisponivel'; end if;
    if linha->>'tipo'='levar' then
      alimento:=servico->>'catalogId';
      if not coalesce(alimento in ('refeicao-pobre','refeicao-modesta','banquete','carne','cerveja-galao','cerveja-caneca','pao','queijo','vinho-comum','vinho-fino'),false)
        then raise exception 'servico_sem_item_fisico'; end if;
      origem:=(linha->>'destino')::uuid;
      conta:=private_ficha.guardador(p_campaign,origem);
      perform private_ficha.guardar(origem,conta->>'tipo', (conta->'items')||jsonb_build_array(jsonb_build_object(
        'id',gen_random_uuid()::text,'itemId',alimento,'equipped',false,'origin','acquired',
        'quantity',(linha->>'quantidade')::int,'customName',left(servico->>'name',120))),
        conta->'coins',md5(p_operation::text||':levar:'||origem::text||':'||(linha->>'item'))::uuid,'Recebeu {item}',alimento);
    end if;
  end loop;
  for linha in select value from jsonb_array_elements(p_linhas) where value->>'tipo'='consumo' loop
    unidades:=(linha->>'quantidade')::int;
    if p_comercio is not null then
      select * into ofertado from private_ficha.comercio_ofertas where id=(linha->>'item')::uuid and comercio=p_comercio;
      if not found or not exists(select 1 from private_ficha.origens_comerciais(p_campaign,p_comercio) o where o.id=ofertado.origem)
        then raise exception 'exemplar_indisponivel'; end if;
      origem:=ofertado.origem;
      exemplar:=ofertado.exemplar;
      ilimitado:=ofertado.unlimited;
    else
      origem:=p_storage;
      exemplar:=linha->>'item';
      select exemplar=any(d.unlimited) into ilimitado from public.codex_storages d where d.id=origem;
    end if;
    conta:=private_ficha.guardador(p_campaign,origem);
    select e into estoque from jsonb_array_elements(conta->'items') e where e->>'id'=exemplar;
    if estoque is null or estoque ? 'objectId' or not coalesce(estoque->>'itemId' in
      ('refeicao-pobre','refeicao-modesta','banquete','carne','cerveja-galao','cerveja-caneca','pao','queijo','vinho-comum','vinho-fino'),false)
      then raise exception 'produto_sem_consumo_local'; end if;
    if not ilimitado then
      if (estoque->>'quantity')::int<unidades then raise exception 'quantidade_insuficiente'; end if;
      select coalesce(jsonb_agg(case when e->>'id'=exemplar then e||jsonb_build_object('quantity',(e->>'quantity')::int-unidades) else e end order by n),'[]'::jsonb)
        into saldo from jsonb_array_elements(conta->'items') with ordinality t(e,n) where e->>'id'<>exemplar or (e->>'quantity')::int>unidades;
      perform private_ficha.guardar(origem,conta->>'tipo',saldo,conta->'coins',gen_random_uuid(),null,null);
      if p_comercio is not null and (estoque->>'quantity')::int=unidades
        then delete from private_ficha.comercio_ofertas where id=ofertado.id; end if;
    end if;
  end loop;
  if jsonb_array_length(p_pagamentos)>0 then
    conta:=private_ficha.guardador(p_campaign,financeiro);
    credito:=conta->'coins';
    for grupo in select pagador from jsonb_to_recordset(p_pagamentos) as x(pagador uuid) group by pagador order by pagador loop
      conta:=private_ficha.guardador(p_campaign,grupo.pagador);
      saldo:=conta->'coins';
      for parcela in
        select moeda,sum(valor)::bigint as total
        from jsonb_to_recordset(p_pagamentos) as x(pagador uuid,moeda text,valor bigint)
        where pagador=grupo.pagador group by moeda order by moeda
      loop
        saldo:=private_ficha.pagar_na_campanha(p_campaign,saldo,parcela.total,parcela.moeda);
        credito:=public.codex_npc_coins(credito,jsonb_build_object(parcela.moeda,parcela.total));
      end loop;
      perform private_ficha.guardar(grupo.pagador,conta->>'tipo',conta->'items',saldo,
        md5(p_operation::text||'pagamento:'||grupo.pagador::text)::uuid,null,null);
    end loop;
    conta:=private_ficha.guardador(p_campaign,financeiro);
    perform private_ficha.guardar(financeiro,conta->>'tipo',conta->'items',credito,
      md5(p_operation::text||'recebimento')::uuid,null,null);
  end if;
end $$;
revoke all on function public.codex_entrega_comercial_lote(uuid,uuid,uuid,int,jsonb,uuid,jsonb) from public,anon;
grant execute on function public.codex_entrega_comercial_lote(uuid,uuid,uuid,int,jsonb,uuid,jsonb) to authenticated;
create function public.codex_entrega_comercial_capability() returns boolean
language sql stable security invoker set search_path='' as $$ select true $$;
revoke all on function public.codex_entrega_comercial_capability() from public,anon;
grant execute on function public.codex_entrega_comercial_capability() to authenticated;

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
  if exists(select 1 from jsonb_array_elements(d.items||novos) a where a->>'itemId'=i->>'itemId' and (not (i ?| array['customName','description','imageId','baseItemId']) or (a->>'customName' is not distinct from i->>'customName' and a->>'description' is not distinct from i->>'description' and a->>'imageId' is not distinct from i->>'imageId' and a->>'baseItemId' is not distinct from i->>'baseItemId')))
   or (c is not null and exists(select 1 from private_ficha.origens_comerciais(p_campaign,c) o, jsonb_array_elements(o.itens) a where a->>'itemId'=i->>'itemId' and (not (i ?| array['customName','description','imageId','baseItemId']) or (a->>'customName' is not distinct from i->>'customName' and a->>'description' is not distinct from i->>'description' and a->>'imageId' is not distinct from i->>'imageId' and a->>'baseItemId' is not distinct from i->>'baseItemId')) and exists(select 1 from private_ficha.comercio_ofertas f where f.comercio=c and f.origem=o.id and f.exemplar=a->>'id'))) then continue; end if;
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
