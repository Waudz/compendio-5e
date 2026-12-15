-- Rollback da 0073: volta o troco da 0067 e a entrega comercial da 0066 (só personagens pagam, sem registro no histórico).
-- Não mexe em dados: moedas já pagas e linhas de histórico gravadas ficam como estão.
drop function if exists public.codex_comercio_0073_capability();
create or replace function private_ficha.pagar_na_campanha(p_campaign uuid,p_coins jsonb,p_valor bigint,p_moeda text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  ativas text[];
  taxas constant jsonb := '{"cp":1,"sp":10,"ep":50,"gp":100,"pp":1000}';
  ordem constant text[] := array['pp','gp','ep','sp','cp'];
  saldo bigint;
  falta bigint;
  troco bigint := -1;
  unidade bigint;
  usadas bigint;
  k text;
  saida jsonb := p_coins;
begin
  select enabled_coins into ativas from public.campaigns where id=p_campaign;
  if (p_moeda=any(ativas)) is not true then raise exception 'moeda_desabilitada'; end if;
  if p_valor is null or p_valor < 0 then raise exception 'operacao_invalida'; end if;
  if p_valor = 0 then return saida; end if;

  saldo := coalesce((saida->>p_moeda)::bigint,0);
  if saldo >= p_valor then
    return jsonb_set(saida,array[p_moeda],to_jsonb(saldo-p_valor));
  end if;

  -- As denominações de 2014 são múltiplas umas das outras. Descendo por valor,
  -- o saldo restante depois da retirada exata só pode exigir uma moeda maior.
  falta := p_valor*(taxas->>p_moeda)::bigint;
  foreach k in array ordem loop
    if not (k=any(ativas)) then continue; end if;
    unidade := (taxas->>k)::bigint;
    saldo := coalesce((saida->>k)::bigint,0);
    usadas := least(saldo,falta/unidade);
    if usadas = 0 then continue; end if;
    saida := jsonb_set(saida,array[k],to_jsonb(saldo-usadas));
    falta := falta-usadas*unidade;
    if falta = 0 then return saida; end if;
  end loop;

  -- Use a menor moeda capaz de cobrir a diferença. Preserve as outras moedas.
  for i in reverse 5..1 loop
    k := ordem[i];
    if not (k=any(ativas)) then continue; end if;
    saldo := coalesce((saida->>k)::bigint,0);
    if saldo = 0 then continue; end if;
    unidade := (taxas->>k)::bigint;
    saida := jsonb_set(saida,array[k],to_jsonb(saldo-1));
    troco := unidade-falta;
    exit;
  end loop;
  if troco < 0 then raise exception 'moedas_insuficientes'; end if;

  foreach k in array ordem loop
    if troco = 0 then return saida; end if;
    if not (k=any(ativas)) then continue; end if;
    unidade := (taxas->>k)::bigint;
    if troco < unidade then continue; end if;
    saldo := coalesce((saida->>k)::bigint,0);
    saida := jsonb_set(saida,array[k],to_jsonb(saldo+troco/unidade));
    troco := troco%unidade;
  end loop;
  if troco <> 0 then raise exception 'troco_indisponivel'; end if;
  return saida;
end $$;

create or replace function public.codex_entrega_comercial_lote(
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
