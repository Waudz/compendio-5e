-- 0061: as cargas e os usos restantes (gasto) acompanham o exemplar em qualquer transferência. Aplicada em produção em 12/12/2026, versão 20261212051515; não reaplicar. Requer a 0060.
-- Hoje o gasto fica em `draft.spentResources["carga:<id>"]` da ficha de origem e nenhuma transferência o move: o item chega cheio e o gasto fica órfão.
-- Aqui o gasto passa a ser a chave `gasto` do exemplar em NPCs e recipientes, e a ficha o converte de e para `spentResources` ao ler (`guardador`) e
-- gravar (`guardar`): confiscar e devolver não restaura cargas; o gasto órfão da origem é removido (`guardar` refaz todas as chaves `carga:`
-- a partir dos itens que ficaram). Numa parte da pilha o gasto fica com o que resta na origem; o item que sai por inteiro o leva (o mesmo vale
-- para venda, compra, distribuição de recipientes e tesouros, ofertas e a transferência total, que usam `codex_trade`). `transferir_item` (jogador)
-- também. Itens sem gasto não mudam. Aditiva: recria funções existentes.
begin;

create or replace function public.codex_npc_inventory_check(p_items jsonb,p_coins jsonb) returns void language plpgsql immutable set search_path='' as $$
begin
 if p_items is null or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)>500 or octet_length(p_items::text)>4000000
   or exists(select 1 from jsonb_array_elements(p_items) i where jsonb_typeof(i)<>'object'
      or exists(select 1 from jsonb_object_keys(i) k where k not in ('id','itemId','quantity','equipped','origin','customName','description','objectId','baseItemId','imageId','proprio','sintonia','raridade','efeitos','gasto'))
      or (i ? 'gasto' and (jsonb_typeof(i->'gasto')<>'number' or (i->>'gasto') !~ '^[0-9]{1,7}$'))   -- 0061
      or (i ? 'sintonia' and jsonb_typeof(i->'sintonia')<>'boolean') or (i ? 'raridade' and coalesce(i->>'raridade','') not in ('common','uncommon','rare','very-rare','legendary','artifact')) or length(coalesce(i->>'efeitos',''))>10000   -- 0054
      or (i ? 'proprio' and (jsonb_typeof(i->'proprio') <> 'object' or octet_length((i->'proprio')::text) > 70000))
      or coalesce(length(i->>'id'),0) not between 1 and 80 or coalesce(i->>'itemId','') !~ '^[a-z0-9]+([.-][a-z0-9]+)*$' or length(i->>'itemId')>200
      or jsonb_typeof(i->'quantity') is distinct from 'number' or (i->>'quantity') !~ '^[0-9]{1,7}$' or (i->>'quantity')::int not between 1 and 1000000
      or (i ? 'imageId' and coalesce(i->>'imageId','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') or length(coalesce(i->>'customName',''))>120 or length(coalesce(i->>'description',''))>10001)
   or (select count(distinct i->>'id') from jsonb_array_elements(p_items) i)<>jsonb_array_length(p_items)
   then raise exception 'inventario_invalido'; end if;
 if p_coins is null or jsonb_typeof(p_coins)<>'object' or exists(select 1 from jsonb_each(p_coins) c where c.key not in ('cp','sp','ep','gp','pp')
     or jsonb_typeof(c.value)<>'number' or (c.value#>>'{}') !~ '^[0-9]{1,9}$') then raise exception 'moedas_invalidas'; end if;
end $$;

create or replace function private_ficha.guardador(p_campaign uuid,p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare d public.codex_storages; s public.character_sheets; n public.codex_npc_inventory;
begin
 select * into d from public.codex_storages where id=p_id and campaign_id=p_campaign for update;
 if found then return jsonb_build_object('tipo','deposito','items',d.items,'coins',d.coins,'dono',coalesce(d.note_id,d.id),'prices',d.prices); end if;
 select * into s from public.character_sheets where character_id=p_id and campaign_id=p_campaign for update;
 if found then return jsonb_build_object('tipo','ficha',
   'items',coalesce((select jsonb_agg(case when jsonb_typeof(s.draft->'spentResources'->('carga:'||(e->>'id')))='number' and (s.draft->'spentResources'->>('carga:'||(e->>'id'))) ~ '^[1-9][0-9]{0,6}$'
        then e||jsonb_build_object('gasto',(s.draft->'spentResources'->>('carga:'||(e->>'id')))::int) else e end order by t.n)
      from jsonb_array_elements(private_ficha.lista(s.draft->'inventory')) with ordinality t(e,n)),'[]'::jsonb),
   'coins',public.codex_npc_coins(s.draft->'currency','{}'::jsonb),'dono',p_id); end if;
 n:=public.codex_npc_inventory_row(p_campaign,p_id);
 return jsonb_build_object('tipo','npc','items',n.items,'coins',n.coins,'dono',p_id);
end $$;

create or replace function private_ficha.guardar(p_id uuid,p_tipo text,p_items jsonb,p_coins jsonb,p_operation uuid,p_movimento text,p_item text) returns void
language plpgsql security definer set search_path='' as $$
declare d jsonb; gastos jsonb; limpo jsonb;
begin
 if p_tipo='deposito' then
  perform public.codex_npc_inventory_check(p_items,p_coins);
  update public.codex_storages set items=p_items,coins=p_coins,
    prices=coalesce((select jsonb_object_agg(p.key,p.value) from jsonb_each(prices) p where exists(select 1 from jsonb_array_elements(p_items) i where i->>'id'=p.key)),'{}'::jsonb),
    version=version+1,updated_at=now() where id=p_id;
 elsif p_tipo='npc' then
  perform public.codex_npc_inventory_check(p_items,p_coins);
  update public.codex_npc_inventory set items=p_items,coins=p_coins where note_id=p_id;
  perform public.codex_npc_inventory_done(p_id,p_operation);
 else
  select draft into d from public.character_sheets where character_id=p_id;
  -- o gasto volta para `spentResources`, uma chave por exemplar que está na ficha; as chaves de itens que saíram deixam de existir
  gastos:=coalesce((select jsonb_object_agg(k.key,k.value) from jsonb_each(case when jsonb_typeof(d->'spentResources')='object' then d->'spentResources' else '{}'::jsonb end) k where k.key not like 'carga:%'),'{}'::jsonb)
    ||coalesce((select jsonb_object_agg('carga:'||(e->>'id'),e->'gasto') from jsonb_array_elements(p_items) e where jsonb_typeof(e->'gasto')='number' and (e->>'gasto')::int>0),'{}'::jsonb);
  limpo:=coalesce((select jsonb_agg(e-'gasto' order by t.n) from jsonb_array_elements(p_items) with ordinality t(e,n)),'[]'::jsonb);
  d:=jsonb_set(jsonb_set(jsonb_set(d,'{inventory}',limpo),'{spentResources}',gastos),'{currency}',coalesce(d->'currency','{}'::jsonb)||'{"cp":0,"sp":0,"ep":0,"gp":0,"pp":0}'::jsonb||p_coins);
  if p_movimento is not null then d:=private_ficha.com_movimento(d,p_movimento,p_item); end if;
  perform private_ficha.gravar(p_id,d,p_operation,'transferencia');
 end if;
end $$;

create or replace function public.codex_trade(p_campaign uuid,p_from uuid,p_to uuid,p_item text,p_quantity int,p_price jsonb,p_operation uuid) returns void
language plpgsql security definer set search_path='' as $$
declare de jsonb; para jsonb; item jsonb; tem int; saida jsonb; itens_de jsonb; itens_para jsonb; total bigint:=0; moeda text; pagador uuid; recebedor uuid; c jsonb; r jsonb; nomes text;
begin
 perform private_ficha.mestre(p_campaign);
 if p_operation is null or p_from is null or p_to is null or p_from=p_to or p_item is null or p_quantity is null or p_quantity<1 then raise exception 'operacao_invalida' using errcode='23514'; end if;
 insert into public.codex_trades(operation,campaign_id) values(p_operation,p_campaign) on conflict do nothing;
 if not found then return; end if;   -- resposta perdida: já foi feita
 -- travas sempre na mesma ordem
 if p_from<p_to then de:=private_ficha.guardador(p_campaign,p_from); para:=private_ficha.guardador(p_campaign,p_to);
 else para:=private_ficha.guardador(p_campaign,p_to); de:=private_ficha.guardador(p_campaign,p_from); end if;
 select e into item from jsonb_array_elements(de->'items') e where e->>'id'=p_item;
 tem:=(item->>'quantity')::int;
 if item is null or tem<p_quantity then raise exception 'quantidade_insuficiente'; end if;
 if p_price is not null then
  if jsonb_typeof(p_price->'v') is distinct from 'number' or (p_price->>'v') !~ '^[0-9]{1,9}$' or coalesce(p_price->>'u','') not in ('cp','sp','ep','gp','pp') then raise exception 'preco_invalido'; end if;
  total:=(p_price->>'v')::bigint*p_quantity; moeda:=p_price->>'u';
 end if;
 pagador:=(para->>'dono')::uuid; recebedor:=(de->>'dono')::uuid;
 if total>0 and pagador=recebedor then raise exception 'operacao_invalida' using errcode='23514'; end if;

 itens_de:=coalesce((select jsonb_agg(case when e->>'id'=p_item then e||jsonb_build_object('quantity',tem-p_quantity) else e end order by n)
   from jsonb_array_elements(de->'items') with ordinality t(e,n) where not (e->>'id'=p_item and tem=p_quantity)),'[]'::jsonb);
 -- o exemplar continua o mesmo (aparência, base, identificação e nome próprio); uma parte da pilha ganha outro id
 saida:=(select jsonb_object_agg(k.key,k.value) from jsonb_each(item) k where ((k.key in ('id','itemId','customName','objectId','baseItemId','imageId','proprio','sintonia','raridade','efeitos') or (k.key='gasto' and p_quantity=tem))) or (k.key='description' and (para->>'tipo'<>'ficha' or item ? 'proprio' or item->>'description' like E'\u2063%')))
   ||jsonb_build_object('quantity',p_quantity,'equipped',false,'origin','acquired');
 if p_quantity<tem or exists(select 1 from jsonb_array_elements(para->'items') e where e->>'id'=p_item) then saida:=saida||jsonb_build_object('id',gen_random_uuid()::text); end if;
 itens_para:=(para->'items')||jsonb_build_array(saida);

 nomes:=case when total>0 then ' por '||total||' '||(case moeda when 'cp' then 'pc' when 'sp' then 'pp' when 'ep' then 'pe' when 'gp' then 'po' else 'pl' end) else '' end;
 perform private_ficha.guardar(p_from,de->>'tipo',itens_de,
   case when total>0 and recebedor=p_from then public.codex_npc_coins(de->'coins',jsonb_build_object(moeda,total)) else de->'coins' end,
   p_operation,case when total>0 then 'Vendeu '||p_quantity||'× {item}'||nomes else 'Entregou '||p_quantity||'× {item}' end,item->>'itemId');
 perform private_ficha.guardar(p_to,para->>'tipo',itens_para,
   case when total>0 and pagador=p_to then private_ficha.pagar(para->'coins',total,moeda) else para->'coins' end,
   p_operation,case when total>0 then 'Comprou '||p_quantity||'× {item}'||nomes else 'Recebeu '||p_quantity||'× {item}' end,item->>'itemId');
 -- quando o item está num depósito, o dinheiro é o da pessoa dona dele (ou do próprio depósito, sem dono)
 if total>0 then
  if recebedor<>p_from then
   r:=private_ficha.guardador(p_campaign,recebedor);
   perform private_ficha.guardar(recebedor,r->>'tipo',r->'items',public.codex_npc_coins(r->'coins',jsonb_build_object(moeda,total)),gen_random_uuid(),null,null);
  end if;
  if pagador<>p_to then
   c:=private_ficha.guardador(p_campaign,pagador);
   perform private_ficha.guardar(pagador,c->>'tipo',c->'items',private_ficha.pagar(c->'coins',total,moeda),gen_random_uuid(),null,null);
  end if;
 end if;
end $$;

create or replace function public.transferir_item(p_origem uuid, p_destino uuid, p_instancia text, p_quantidade integer, p_operacao uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  o public.character_sheets; t public.character_sheets; de jsonb; para jsonb; item jsonb; qtd integer; novo_id text; viaja jsonb := '[]'::jsonb; nome_origem text; nome_destino text;
begin
  if p_operacao is null or p_instancia is null or p_destino is null or p_origem = p_destino or p_quantidade is null or p_quantidade < 1 then raise exception 'operacao_invalida' using errcode = '23514'; end if;
  -- trava sempre na mesma ordem (evita impasse entre duas transferências cruzadas)
  perform 1 from public.character_sheets c where c.character_id in (p_origem, p_destino) order by c.character_id for update;
  o := private_ficha.travar(p_origem);
  if p_operacao::text = any (o.operacoes) then return private_ficha.resultado_item(o); end if;
  select * into t from public.character_sheets c where c.character_id = p_destino and c.campaign_id = o.campaign_id;
  if not found then raise exception 'destino_invalido' using errcode = 'P0002'; end if;
  de := o.draft; para := t.draft; item := private_ficha.item_de(de, p_instancia);
  if item is null then raise exception 'item_inexistente' using errcode = 'P0002'; end if;
  qtd := (item ->> 'quantity')::integer;
  if p_quantidade > qtd then raise exception 'quantidade_invalida' using errcode = '23514'; end if;
  novo_id := p_instancia;
  if p_quantidade < qtd or private_ficha.item_de(para, p_instancia) is not null then novo_id := gen_random_uuid()::text; end if;

  if p_quantidade = qtd then
    select coalesce(jsonb_agg(c || jsonb_build_object('itemInstancia', novo_id)), '[]'::jsonb) into viaja
      from jsonb_array_elements(private_ficha.lista(de #> '{play,concedidos}')) c where c ->> 'itemInstancia' = p_instancia;
    de := private_ficha.trocar_item(de, p_instancia, null);
    if jsonb_array_length(viaja) > 0 then
      de := jsonb_set(de, '{play,concedidos}', coalesce((select jsonb_agg(c) from jsonb_array_elements(private_ficha.lista(de #> '{play,concedidos}')) c where c ->> 'itemInstancia' is distinct from p_instancia), '[]'::jsonb));
    end if;
  else
    de := private_ficha.trocar_item(de, p_instancia, item || jsonb_build_object('quantity', qtd - p_quantidade));
  end if;
  -- 0061: o gasto de cargas acompanha o exemplar que muda de mãos por inteiro; numa parte da pilha, fica com o que resta na origem
  if p_quantidade = qtd and jsonb_typeof(de #> array['spentResources', 'carga:' || p_instancia]) = 'number' then
    para := jsonb_set(para, '{spentResources}', coalesce(para -> 'spentResources', '{}'::jsonb) || jsonb_build_object('carga:' || novo_id, de #> array['spentResources', 'carga:' || p_instancia]));
    de := jsonb_set(de, '{spentResources}', (de -> 'spentResources') - ('carga:' || p_instancia));
  end if;
  item := item || jsonb_build_object('id', novo_id, 'quantity', p_quantidade, 'equipped', false, 'origin', 'acquired');
  para := jsonb_set(para, '{inventory}', private_ficha.lista(para -> 'inventory') || jsonb_build_array(item));
  nome_origem := left(coalesce(nullif(btrim(o.draft ->> 'name'), ''), 'outro personagem'), 60);
  -- o nome do destinatário mostrado ao remetente é o PÚBLICO (a ficha dele é privada)
  select left(coalesce(nullif(btrim(n.title), ''), 'outro personagem'), 60) into nome_destino from public.notes n where n.id = p_destino;
  de := private_ficha.com_movimento(de, 'Enviou ' || p_quantidade || '× {item} para ' || coalesce(nome_destino, 'outro personagem'), item ->> 'itemId');
  para := private_ficha.com_movimento(para, 'Recebeu ' || p_quantidade || '× {item} de ' || nome_origem, item ->> 'itemId');
  if jsonb_array_length(viaja) > 0 then
    if jsonb_array_length(private_ficha.lista(para #> '{play,concedidos}')) + jsonb_array_length(viaja) > 40 then raise exception 'destino_cheio' using errcode = '23514'; end if;
    para := jsonb_set(para, '{play,concedidos}', private_ficha.lista(para #> '{play,concedidos}') || viaja);
  end if;
  perform private_ficha.gravar(p_destino, para, p_operacao, 'transferencia');
  o := private_ficha.gravar(p_origem, de, p_operacao, 'transferencia');
  return private_ficha.resultado_item(o);
end $$;

commit;
