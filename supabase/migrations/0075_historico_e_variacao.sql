-- Histórico consolidado de movimentações e variação por linha na caixa de venda.
-- Requer 0073. Cria UMA tabela nova (public.codex_movimentacoes), só de leitura para o app, preenchida por gatilhos
-- nas fichas, nos inventários de NPC e nos recipientes. Não altera nem apaga dados existentes.
-- Rollback: rollback/0075_historico_e_variacao_down.sql (apaga a tabela e os gatilhos e reaplica a entrega da 0073).

-- 1) A tabela. Uma linha por mudança de quantidade (moeda ou exemplar), com antes e depois, quem fez e a origem.
--    Ajustes manuais seguidos no mesmo campo, pela mesma pessoa, em poucos segundos, viram uma linha só.
create table public.codex_movimentacoes (
  id bigint generated always as identity primary key,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  alvo_tipo text not null check (alvo_tipo in ('ficha','npc','recipiente')),
  alvo_id uuid not null,
  alvo_nome text not null default '' check (char_length(alvo_nome)<=120),
  ator uuid,
  origem text not null check (origem in ('compra','venda','recompensa','transferencia','consumo','ajuste')),
  texto text not null default '' check (char_length(texto)<=160),
  tipo text not null check (tipo in ('moeda','item')),
  chave text not null check (char_length(chave)<=120),
  item jsonb check (item is null or (jsonb_typeof(item)='object' and octet_length(item::text)<=8000)),
  delta integer not null,
  antes integer not null,
  depois integer not null,
  transacao bigint not null default txid_current(),
  em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index codex_movimentacoes_campanha on public.codex_movimentacoes (campaign_id, em desc);
create index codex_movimentacoes_alvo on public.codex_movimentacoes (alvo_id, em desc);
alter table public.codex_movimentacoes enable row level security;
revoke all on public.codex_movimentacoes from public, anon, authenticated;
grant select on public.codex_movimentacoes to authenticated;
-- o mestre vê tudo da campanha; o jogador vê só as fichas que são dele
create policy codex_movimentacoes_ler on public.codex_movimentacoes for select to authenticated using (
  public.is_master(campaign_id)
  or (alvo_tipo='ficha' and exists (select 1 from public.character_sheets c where c.character_id=alvo_id and c.owner_id=(select auth.uid())))
);

-- 2) De onde veio a mudança: o texto que a operação gravou no histórico da ficha, ou a origem que a operação declarou.
create function private_ficha.origem_do_movimento(p_texto text) returns text language sql immutable set search_path='' as $$
  select case
    when p_texto like 'Comprou%' or p_texto like 'Pagou%' or p_texto like 'Serviço:%' then 'compra'
    when p_texto like 'Vendeu%' then 'venda'
    when p_texto like 'Recebeu%do mestre' or p_texto like 'Recebeu%do loot' or p_texto like 'Recebeu moedas do mestre%' then 'recompensa'
    when p_texto like 'Enviou%' or p_texto like 'Entregou%' or p_texto like 'Recebeu%' then 'transferencia'
    when p_texto like 'Usou%' then 'consumo'
    else 'ajuste' end
$$;

create function private_ficha.registrar_movimentacoes(
  p_campaign uuid, p_alvo_tipo text, p_alvo uuid, p_nome text,
  p_itens_antes jsonb, p_itens_depois jsonb, p_moedas_antes jsonb, p_moedas_depois jsonb, p_texto text
) returns void language plpgsql security definer set search_path='' as $$
declare
  declarada text := nullif(current_setting('compendio.origem', true), '');
  texto_op text := nullif(current_setting('compendio.texto', true), '');
  v_origem text; v_texto text; m record; ultimo public.codex_movimentacoes; quem uuid := (select auth.uid());
begin
  v_texto := coalesce(p_texto, texto_op, '');
  v_origem := private_ficha.origem_do_movimento(coalesce(p_texto, ''));
  if declarada is not null and v_origem not in ('consumo') then
    -- numa venda, quem recebe o dinheiro e entrega a mercadoria está vendendo
    v_origem := case when declarada='compra' and p_alvo_tipo<>'ficha' then 'venda' else declarada end;
  end if;
  -- guarda a origem desta operação para os outros lados da mesma transação (ex.: o recipiente que pagou ou recebeu)
  if p_texto is not null and declarada is null then
    perform set_config('compendio.origem_inferida', v_origem, true);
    perform set_config('compendio.texto_inferido', left(p_texto,160), true);
    -- o outro lado pode ter sido salvo antes (ex.: o estoque que entregou): corrige a origem dele
    if v_origem <> 'ajuste' then
      update public.codex_movimentacoes x set origem = case when v_origem='compra' then 'venda' else v_origem end, texto = case when x.texto='' then left(p_texto,160) else x.texto end
       where x.transacao = txid_current() and x.origem = 'ajuste' and x.alvo_tipo <> 'ficha';
    end if;
  elsif p_texto is null and declarada is null and nullif(current_setting('compendio.origem_inferida', true), '') is not null then
    v_origem := current_setting('compendio.origem_inferida', true);
    if v_origem='compra' and p_alvo_tipo<>'ficha' then v_origem := 'venda'; end if;
    v_texto := coalesce(nullif(v_texto, ''), current_setting('compendio.texto_inferido', true), '');
  end if;
  for m in
    with a as (
      select k as chave, 'moeda' as tipo, null::jsonb as item, (case when jsonb_typeof(p_moedas_antes->k)='number' then (p_moedas_antes->>k)::numeric else 0 end) as q
        from unnest(array['cp','sp','ep','gp','pp']) k
      union all
      select e->>'id', 'item', e, case when jsonb_typeof(e->'quantity')='number' then (e->>'quantity')::numeric else 1 end
        from jsonb_array_elements(case when jsonb_typeof(p_itens_antes)='array' then p_itens_antes else '[]'::jsonb end) e where e ? 'id'
    ), d as (
      select k as chave, 'moeda' as tipo, null::jsonb as item, (case when jsonb_typeof(p_moedas_depois->k)='number' then (p_moedas_depois->>k)::numeric else 0 end) as q
        from unnest(array['cp','sp','ep','gp','pp']) k
      union all
      select e->>'id', 'item', e, case when jsonb_typeof(e->'quantity')='number' then (e->>'quantity')::numeric else 1 end
        from jsonb_array_elements(case when jsonb_typeof(p_itens_depois)='array' then p_itens_depois else '[]'::jsonb end) e where e ? 'id'
    )
    select coalesce(d.chave, a.chave) as chave, coalesce(d.tipo, a.tipo) as tipo, coalesce(d.item, a.item) as item,
           least(coalesce(a.q, 0), 2000000000)::int as antes, least(coalesce(d.q, 0), 2000000000)::int as depois
      from a full join d on a.chave = d.chave and a.tipo = d.tipo
     where coalesce(a.q, 0) <> coalesce(d.q, 0)
     limit 200
  loop
    ultimo := null;
    if v_origem = 'ajuste' then
      select * into ultimo from public.codex_movimentacoes x
       where x.alvo_id = p_alvo and x.tipo = m.tipo and x.chave = m.chave and x.origem = 'ajuste'
         and x.ator is not distinct from quem and x.atualizado_em > now() - interval '3 seconds'
       order by x.id desc limit 1;
    end if;
    if ultimo.id is not null then
      if ultimo.antes = m.depois then
        delete from public.codex_movimentacoes where id = ultimo.id;   -- voltou ao valor de antes: nada aconteceu
      else
        update public.codex_movimentacoes set delta = m.depois - ultimo.antes, depois = m.depois, atualizado_em = now(),
          item = coalesce(m.item - 'quantity', item) where id = ultimo.id;
      end if;
    else
      insert into public.codex_movimentacoes (campaign_id, alvo_tipo, alvo_id, alvo_nome, ator, origem, texto, tipo, chave, item, delta, antes, depois)
      values (p_campaign, p_alvo_tipo, p_alvo, left(coalesce(p_nome, ''), 120), quem, v_origem, left(v_texto, 160), m.tipo, left(m.chave, 120),
              case when m.item is null then null else m.item - 'quantity' - 'gasto' end, m.depois - m.antes, m.antes, m.depois);
    end if;
  end loop;
exception when others then
  -- o histórico nunca impede a operação: se algo der errado aqui, a ficha é salva do mesmo jeito
  raise warning 'codex_movimentacoes: %', sqlerrm;
end $$;
revoke all on function private_ficha.registrar_movimentacoes(uuid,text,uuid,text,jsonb,jsonb,jsonb,jsonb,text) from public, anon, authenticated;
revoke all on function private_ficha.origem_do_movimento(text) from public, anon, authenticated;

-- 3) Gatilhos. Na ficha, o texto novo do histórico (quando a operação escreveu um) diz a origem.
create function private_ficha.movimentacoes_da_ficha() returns trigger language plpgsql security definer set search_path='' as $$
declare novo jsonb := private_ficha.lista(new.draft #> '{play,historico}') -> 0; velho jsonb := private_ficha.lista(old.draft #> '{play,historico}') -> 0;
begin
  if new.campaign_id is null
     or ((new.draft -> 'inventory') is not distinct from (old.draft -> 'inventory') and (new.draft -> 'currency') is not distinct from (old.draft -> 'currency')) then
    return null;
  end if;
  perform private_ficha.registrar_movimentacoes(new.campaign_id, 'ficha', new.character_id, new.draft ->> 'name',
    old.draft -> 'inventory', new.draft -> 'inventory', old.draft -> 'currency', new.draft -> 'currency',
    case when novo is not null and novo is distinct from velho then novo ->> 'texto' end);
  return null;
end $$;
create function private_ficha.movimentacoes_do_recipiente() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.items is not distinct from old.items and new.coins is not distinct from old.coins then return null; end if;
  perform private_ficha.registrar_movimentacoes(new.campaign_id, 'recipiente', new.id, new.name, old.items, new.items, old.coins, new.coins, null);
  return null;
end $$;
create function private_ficha.movimentacoes_do_npc() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.items is not distinct from old.items and new.coins is not distinct from old.coins then return null; end if;
  perform private_ficha.registrar_movimentacoes(new.campaign_id, 'npc', new.note_id, (select n.title from public.notes n where n.id = new.note_id),
    old.items, new.items, old.coins, new.coins, null);
  return null;
end $$;
revoke all on function private_ficha.movimentacoes_da_ficha(), private_ficha.movimentacoes_do_recipiente(), private_ficha.movimentacoes_do_npc() from public, anon, authenticated;
create trigger zz_movimentacoes after update of draft on public.character_sheets for each row execute function private_ficha.movimentacoes_da_ficha();
create trigger zz_movimentacoes after update of items, coins on public.codex_storages for each row execute function private_ficha.movimentacoes_do_recipiente();
create trigger zz_movimentacoes after update of items, coins on public.codex_npc_inventory for each row execute function private_ficha.movimentacoes_do_npc();

-- 4) Entrega comercial (0073) com variação por linha e origem "compra"/"venda" declarada para o histórico.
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

-- 5) As variações de aparência cadastradas no catálogo (nomes e descrições narrativas) nunca eram devolvidas ao app: agora o mestre as recebe.
--    Jogadores continuam sem elas. Só acrescenta um campo ao que a função já devolvia.
create or replace function public.codex_definitions_for(p_campaign uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
declare master boolean;
begin
 if auth.uid() is null or not public.is_member(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 master:=public.is_master(p_campaign);
 return coalesce((
  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('kind',d.kind,'definitionId',d.definition_id,
    'baseId',case when master then d.base_id end,'version',d.version,
    'data',jsonb_build_object('definition',d.data->'definition','descricao',d.data->'descricao','variacoes',case when master then d.data->'variacoes' end))) order by d.updated_at,d.definition_id)
  from public.campaign_definitions d where d.campaign_id=p_campaign and (master
   -- definições de criaturas são exclusivas do mestre, mesmo com a página totalmente revelada
   or (d.kind='item' and exists(select 1 from public.campaign_known_items k where k.campaign_id=p_campaign and k.definition_id=d.definition_id))
   or (d.kind='item' and exists(select 1 from public.campaign_codex c join public.notes n on n.id=c.id
        where c.campaign_id=p_campaign and c.category=d.kind and c.system_id='dnd5e-2014' and c.definition_id=d.definition_id
         and c.visible and c.deleted_at is null and n.deleted_at is null and public.codex_identified(c.revealed,n.meta->'sheet')))
   or (d.kind='item' and exists(select 1 from private_ficha.itens_vistos v join public.character_sheets s on s.character_id=v.character_id
        where s.campaign_id=p_campaign and s.owner_id=auth.uid() and v.item_id=d.definition_id)))
 ),'[]'::jsonb) || coalesce((
  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('kind','item','definitionId',m.token,'version',1,'mask',true,
    'identifiesAs',case when master then m.definition_id end,
    'document',case when m.definition_id ~ '^custom-desc-(carta|mapa|livro|diario-encontrado|documento|objeto-relevante)-' then true end,
    'data',jsonb_build_object('definition',jsonb_strip_nulls(jsonb_build_object('id',m.token,'en','Unidentified','nome',m.nome,'categoria',coalesce(m.base->>'categoria','equipamento'),'raridade','mundano','peso',m.peso,'arma',m.base->'arma','armadura',m.base->'armadura','imagem',m.base->'imagem')),
      'descricao',nullif(m.descricao,'')))) order by m.created_at,m.token)
  from private_ficha.mascaras m where m.campaign_id=p_campaign and m.identified_at is null and (master
   or exists(select 1 from private_ficha.itens_vistos v join public.character_sheets s on s.character_id=v.character_id
        where s.campaign_id=p_campaign and s.owner_id=auth.uid() and v.item_id=m.token))
 ),'[]'::jsonb);
end $$;

-- O app pergunta antes de mostrar o histórico consolidado e a escolha de variação na caixa de venda.
create or replace function public.codex_comercio_0075_capability() returns boolean language sql stable set search_path='' as $$ select true $$;
revoke all on function public.codex_comercio_0075_capability() from public,anon;
grant execute on function public.codex_comercio_0075_capability() to authenticated;
