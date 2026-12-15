-- 0076: corrige "column reference \"n\" is ambiguous" em codex_entrega_comercial_lote (introduzido na 0075).
-- A variável de contagem "n" colidia com a coluna de ordem "n" do jsonb_array_elements ... with ordinality, o que quebrava a
-- entrega de refeição/consumo do estoque. Só renomeia a coluna de ordem para "ord"; o restante da função é idêntico à 0075.
-- Compatível: create or replace, sem mudar assinatura, tabelas nem dados.

create or replace function public.codex_entrega_comercial_lote(
  p_campaign uuid, p_comercio uuid, p_storage uuid, p_version int, p_linhas jsonb, p_operation uuid, p_pagamentos jsonb default '[]'::jsonb
) returns void language plpgsql security definer set search_path='' as $$
declare loja text; texto text; grupo record; linha jsonb; origem uuid; alvos uuid[]; financeiro uuid; conta jsonb; saldo jsonb; credito jsonb; parcela record; servicos_id uuid; servico jsonb; alimento text; estoque jsonb; ofertado private_ficha.comercio_ofertas; exemplar text; ilimitado boolean; unidades int; aparencia jsonb; n int:=0; destino jsonb; ultimo jsonb;
begin
  perform private_ficha.mestre(p_campaign);
  if (p_comercio is null) = (p_storage is null) or p_operation is null
    or jsonb_typeof(p_linhas) is distinct from 'array' or jsonb_array_length(p_linhas) not between 1 and 60
    or jsonb_typeof(p_pagamentos) is distinct from 'array' or jsonb_array_length(p_pagamentos)>60 then
    raise exception 'operacao_invalida';
  end if;
  insert into public.codex_trades(operation,campaign_id) values(p_operation,p_campaign) on conflict do nothing;
  if not found then return; end if;
  perform set_config('compendio.origem','compra',true);
  if p_comercio is not null then
    select c.financeiro,c.service_storage into financeiro,servicos_id from private_ficha.comercios c where id=p_comercio and campaign_id=p_campaign and version=p_version for update;
    if not found then raise exception 'comercio_desatualizado'; end if;
    select c.nome into loja from private_ficha.comercios c where c.id=p_comercio;
    perform set_config('compendio.texto',left('Venda em '||coalesce(loja,'comércio'),160),true);
    select coalesce(array_agg(distinct a.origem),'{}') into alvos
    from private_ficha.comercio_ofertas a join jsonb_array_elements(p_linhas) x
      on a.id::text=x->>'item'
    where a.comercio=p_comercio and coalesce(x->>'tipo','produto') in ('produto','consumo');
  else
    select coalesce(d.note_id,d.id),d.id into financeiro,servicos_id from public.codex_storages d where id=p_storage and campaign_id=p_campaign and version=p_version and kind='estoque' for update;
    if not found then raise exception 'conflito_de_versao'; end if;
    select d.name into loja from public.codex_storages d where d.id=p_storage;
    perform set_config('compendio.texto',left('Venda em '||coalesce(loja,'comércio'),160),true);
    alvos:=array[p_storage];
  end if;
  for linha in select value from jsonb_array_elements(p_linhas) loop
    if jsonb_typeof(linha->'quantidade') is distinct from 'number'
      or coalesce(linha->>'quantidade','') !~ '^[1-9][0-9]{0,3}$'
      or not exists(select 1 from public.character_sheets s where s.character_id=(linha->>'destino')::uuid and s.campaign_id=p_campaign)
      or coalesce(linha->>'tipo','produto') not in ('produto','consumo','servico','levar')
      or nullif(btrim(linha->>'item'),'') is null then raise exception 'operacao_invalida'; end if;
    -- 0075: variação por linha (só nome, descrição e imagem do exemplar entregue; a mecânica continua a do catálogo)
    if linha ? 'aparencia' and (jsonb_typeof(linha->'aparencia') is distinct from 'object'
      or coalesce(linha->>'tipo','produto') not in ('produto','levar') or p_comercio is not null
      or exists(select 1 from jsonb_each(linha->'aparencia') k where k.key not in ('customName','description','imageId') or jsonb_typeof(k.value) is distinct from 'string')
      or char_length(coalesce(linha#>>'{aparencia,customName}',''))>120 or char_length(coalesce(linha#>>'{aparencia,description}',''))>4000
      or char_length(coalesce(linha#>>'{aparencia,imageId}',''))>200) then raise exception 'operacao_invalida'; end if;
    alvos:=coalesce(alvos,'{}')||(linha->>'destino')::uuid;
  end loop;
  if exists (select 1 from jsonb_array_elements(p_linhas) x group by x->>'destino',x->>'item',coalesce(x->>'tipo','produto'),x#>>'{aparencia,customName}' having count(*)>1)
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
        -- 0073: quem paga pode ser um personagem com ficha ou um NPC da campanha (acompanhante)
        or not (exists(select 1 from public.character_sheets s where s.character_id=(linha->>'pagador')::uuid and s.campaign_id=p_campaign)
          or exists(select 1 from public.campaign_codex c where c.id=(linha->>'pagador')::uuid and c.campaign_id=p_campaign and c.category='npc' and c.deleted_at is null))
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
    from jsonb_array_elements(p_linhas) x where coalesce(x->>'tipo','produto')='produto' and not x ? 'aparencia' group by (x->>'destino')::uuid order by 1
  loop
    if p_comercio is not null then
      perform public.codex_comercio_vender(p_campaign,p_comercio,p_version,grupo.destino,grupo.ofertas,false,md5(p_operation::text||grupo.destino::text)::uuid);
    else
      perform public.codex_trade_batch(p_campaign,p_storage,grupo.destino,grupo.estoque,false,md5(p_operation::text||grupo.destino::text)::uuid);
    end if;
  end loop;
  -- 0075: cada linha com variação sai sozinha; codex_trade sempre põe o exemplar entregue no fim do inventário de quem recebe
  for linha in select value from jsonb_array_elements(p_linhas) where coalesce(value->>'tipo','produto')='produto' and value ? 'aparencia' order by value->>'destino',value->>'item' loop
    n:=n+1;
    perform public.codex_trade(p_campaign,p_storage,(linha->>'destino')::uuid,linha->>'item',(linha->>'quantidade')::int,null,md5(p_operation::text||':variacao:'||n)::uuid);
    destino:=private_ficha.guardador(p_campaign,(linha->>'destino')::uuid);
    ultimo:=destino->'items'->-1;
    if ultimo is null or ultimo ? 'objectId' then raise exception 'operacao_invalida'; end if;
    ultimo:=(ultimo-'customName'-'description'-'imageId')||jsonb_strip_nulls(jsonb_build_object(
      'customName',nullif(left(btrim(linha#>>'{aparencia,customName}'),120),''),
      'description',nullif(linha#>>'{aparencia,description}',''),
      'imageId',nullif(linha#>>'{aparencia,imageId}','')));
    perform private_ficha.guardar((linha->>'destino')::uuid,destino->>'tipo',
      ((destino->'items')-(jsonb_array_length(destino->'items')-1))||jsonb_build_array(ultimo),destino->'coins',
      md5(p_operation::text||':aparencia:'||n)::uuid,null,null);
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
        'quantity',(linha->>'quantidade')::int,'customName',left(coalesce(nullif(btrim(linha#>>'{aparencia,customName}'),''),servico->>'name'),120))
          ||jsonb_strip_nulls(jsonb_build_object('description',nullif(linha#>>'{aparencia,description}',''),'imageId',nullif(linha#>>'{aparencia,imageId}','')))),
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
      select coalesce(jsonb_agg(case when e->>'id'=exemplar then e||jsonb_build_object('quantity',(e->>'quantity')::int-unidades) else e end order by ord),'[]'::jsonb)
        into saldo from jsonb_array_elements(conta->'items') with ordinality t(e,ord) where e->>'id'<>exemplar or (e->>'quantity')::int>unidades;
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
      texto:=null;
      for parcela in
        select moeda,sum(valor)::bigint as total
        from jsonb_to_recordset(p_pagamentos) as x(pagador uuid,moeda text,valor bigint)
        where pagador=grupo.pagador group by moeda order by moeda
      loop
        saldo:=private_ficha.pagar_na_campanha(p_campaign,saldo,parcela.total,parcela.moeda);
        texto:=concat_ws(' ',texto,parcela.total::text||' '||case parcela.moeda when 'cp' then 'PC' when 'sp' then 'PP' when 'ep' then 'PE' when 'gp' then 'PO' else 'PL' end);
        credito:=public.codex_npc_coins(credito,jsonb_build_object(parcela.moeda,parcela.total));
      end loop;
      -- 0073: a saída de moedas fica no histórico da ficha de quem pagou (aviso persistente para o jogador)
      perform private_ficha.guardar(grupo.pagador,conta->>'tipo',conta->'items',saldo,
        md5(p_operation::text||'pagamento:'||grupo.pagador::text)::uuid,
        'Pagou '||coalesce(texto,'')||coalesce(' em '||left(loja,80),''),null);
    end loop;
    conta:=private_ficha.guardador(p_campaign,financeiro);
    perform private_ficha.guardar(financeiro,conta->>'tipo',conta->'items',credito,
      md5(p_operation::text||'recebimento')::uuid,null,null);
  end if;
end $$;
revoke all on function public.codex_entrega_comercial_lote(uuid,uuid,uuid,int,jsonb,uuid,jsonb) from public,anon;
grant execute on function public.codex_entrega_comercial_lote(uuid,uuid,uuid,int,jsonb,uuid,jsonb) to authenticated;
