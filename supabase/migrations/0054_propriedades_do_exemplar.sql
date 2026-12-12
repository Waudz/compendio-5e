-- 0054 (aplicada em produção em 12/12/2026, versão 20261212045042; não reaplicar; depende da 0053): propriedades de UM exemplar, sem mudar a definição do catálogo.
-- `sintonia` (exigir ou dispensar), `raridade` e `efeitos` acompanham entrega, inventários de NPC, comércio, recipientes e
-- tesouros; `codex_attune` respeita `sintonia`; só o mestre altera. Descrições passam a aceitar 10.000 caracteres.
-- Aditiva: nenhum registro é alterado.
begin;
create or replace function public.codex_npc_inventory_check(p_items jsonb,p_coins jsonb) returns void language plpgsql immutable set search_path='' as $$
begin
 if p_items is null or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)>500 or octet_length(p_items::text)>4000000
   or exists(select 1 from jsonb_array_elements(p_items) i where jsonb_typeof(i)<>'object'
      or exists(select 1 from jsonb_object_keys(i) k where k not in ('id','itemId','quantity','equipped','origin','customName','description','objectId','baseItemId','imageId','proprio','sintonia','raridade','efeitos'))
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

create or replace function public.codex_grant_item(p_campaign uuid,p_character uuid,p_definition_id text,p_quantity integer,p_mask jsonb,p_operation uuid) returns void
language plpgsql security definer set search_path='' as $$
declare s public.character_sheets; d jsonb; item_id text; unidade jsonb; novos jsonb:='[]'::jsonb; base_id text; imagem text:=nullif(p_mask->>'imageId',''); oculto boolean:=p_mask is not null and coalesce(p_mask->>'identificado','')<>'true';
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 if p_operation is null or p_quantity is null or p_quantity not between 1 and 1000 or (p_mask is not null and coalesce(p_mask->>'identificado','')<>'true' and p_quantity>20)
   or coalesce(p_definition_id,'') !~ '^[a-z0-9]+([.-][a-z0-9]+)*$' or length(p_definition_id)>200 or p_definition_id like 'unid-%' then
  raise exception 'operacao_invalida' using errcode='23514'; end if;
 if p_definition_id like 'custom-%' and not exists(select 1 from public.campaign_definitions x where x.campaign_id=p_campaign and x.kind='item' and x.definition_id=p_definition_id) then
  raise exception 'definicao_inexistente' using errcode='P0002'; end if;
 select * into s from public.character_sheets c where c.character_id=p_character and c.campaign_id=p_campaign for update;
 if not found then raise exception 'destino_invalido' using errcode='P0002'; end if;
 if p_operation::text=any(s.operacoes) then return; end if;
 base_id:=nullif(p_mask->>'baseItemId','');
 if base_id is not null and (base_id !~ '^[a-z0-9]+([.-][a-z0-9]+)*$' or length(base_id)>200) then raise exception 'operacao_invalida' using errcode='23514'; end if;
 if imagem is not null and not exists(select 1 from public.campaign_image_gallery g where g.id=case when imagem ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then imagem::uuid end and g.campaign_id=p_campaign and g.tipo='Item') then raise exception 'imagem_indisponivel' using errcode='P0002'; end if;
 for n in 1..case when not oculto then 1 else p_quantity end loop
  item_id:=case when not oculto then p_definition_id else private_ficha.mascarar(p_campaign,p_definition_id,p_mask-'baseItemId'-'identificado'-'imageId'-'customName'-'description'-'sintonia'-'raridade'-'efeitos') end;
  unidade:=jsonb_strip_nulls(jsonb_build_object('id',gen_random_uuid()::text,'itemId',item_id,'quantity',case when not oculto then p_quantity else 1 end,'equipped',false,'origin','acquired','baseItemId',base_id,'imageId',imagem,
    -- 0054: sintonização, raridade e efeitos deste exemplar (valem também depois de identificado)
    'sintonia',case when jsonb_typeof(p_mask->'sintonia')='boolean' then p_mask->'sintonia' end,
    'raridade',case when p_mask->>'raridade' in ('common','uncommon','rare','very-rare','legendary','artifact') then p_mask->>'raridade' end,
    'efeitos',nullif(left(p_mask->>'efeitos',10000),''),
    -- 0053: personalização do exemplar, só quando entregue identificado
    'customName',case when not oculto then nullif(left(btrim(p_mask->>'customName'),120),'') end,
    'description',case when not oculto then nullif(left(p_mask->>'description',10001),'') end));
  novos:=novos||jsonb_build_array(unidade);
 end loop;
 d:=jsonb_set(s.draft,'{inventory}',private_ficha.lista(s.draft->'inventory')||novos);
 d:=private_ficha.com_movimento(d,'Recebeu '||p_quantity||'× {item} do mestre',item_id);
 perform private_ficha.gravar(p_character,d,p_operation,'transferencia');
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
 saida:=(select jsonb_object_agg(k.key,k.value) from jsonb_each(item) k where k.key in ('id','itemId','customName','objectId','baseItemId','imageId','proprio','sintonia','raridade','efeitos') or (k.key='description' and (para->>'tipo'<>'ficha' or item ? 'proprio' or item->>'description' like E'\u2063%')))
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

create or replace function public.codex_storage_loot_collect(p_campaign uuid,p_storage uuid,p_item text,p_coin text,p_quantity int,p_operation uuid,p_encounter text,p_encounter_version bigint,p_name text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.codex_storages; enc public.campaign_encounters; posicao int; item jsonb; tem int; nome text; premio jsonb; lista jsonb; itens jsonb; moedas jsonb;
begin
 perform private_ficha.mestre(p_campaign);
 if p_operation is null or p_quantity is null or p_quantity not between 1 and 9999 or (p_item is null)=(p_coin is null) or coalesce(p_encounter,'')='' or (p_coin is not null and p_coin not in ('cp','sp','gp')) then raise exception 'operacao_invalida' using errcode='23514'; end if;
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
  if moeda not in ('cp','sp','gp') then raise exception 'moedas_invalidas'; end if;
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

create or replace function public.codex_attune(p_character_id uuid,p_instancia text,p_ativa boolean,p_operacao uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.character_sheets; item jsonb; d jsonb; qtd int;
begin
 if p_operacao is null or p_instancia is null or p_ativa is null then raise exception 'operacao_invalida' using errcode='23514'; end if;
 s:=private_ficha.travar(p_character_id);
 if p_operacao::text=any(s.operacoes) then return private_ficha.resultado_item(s); end if;
 item:=private_ficha.item_de(s.draft,p_instancia);
 if item is null then raise exception 'item_inexistente' using errcode='P0002'; end if;
 if p_ativa then
  if item->>'itemId' like 'unid-%' then raise exception 'item_nao_identificado'; end if;
  if item->'attuned'='true'::jsonb then return private_ficha.resultado_item(s); end if;
  if not coalesce(case when jsonb_typeof(item->'sintonia')='boolean' then (item->>'sintonia')::boolean end,   -- 0054: o exemplar manda
     (select x.data#>>'{definition,sintonia}'='true' from public.campaign_definitions x where x.campaign_id=s.campaign_id and x.kind='item' and x.definition_id=item->>'itemId'),
     exists(select 1 from private_ficha.itens_sintonia t where t.item_id=item->>'itemId')) then raise exception 'item_sem_sintonia'; end if;
  if (select count(*) from jsonb_array_elements(private_ficha.lista(s.draft->'inventory')) e where e->'attuned'='true'::jsonb)>=3 then raise exception 'limite_sintonia'; end if;
  if exists(select 1 from jsonb_array_elements(private_ficha.lista(s.draft->'inventory')) e where e->'attuned'='true'::jsonb and e->>'itemId'=item->>'itemId') then raise exception 'sintonia_repetida'; end if;
  qtd:=(item->>'quantity')::int;
  if qtd>1 then
   if item ? 'objectId' then raise exception 'operacao_invalida' using errcode='23514'; end if;
   d:=private_ficha.trocar_item(s.draft,p_instancia,item||jsonb_build_object('quantity',qtd-1));
   d:=jsonb_set(d,'{inventory}',(d->'inventory')||jsonb_build_array(item||jsonb_build_object('id',gen_random_uuid()::text,'quantity',1,'attuned',true)));
  else d:=private_ficha.trocar_item(s.draft,p_instancia,item||jsonb_build_object('attuned',true)); end if;
  d:=private_ficha.com_movimento(d,'Sintonizou {item}',item->>'itemId');
 else
  d:=private_ficha.com_movimento(private_ficha.trocar_item(s.draft,p_instancia,item-'attuned'),'Encerrou a sintonização de {item}',item->>'itemId');
 end if;
 perform set_config('compendio.sintonia','on',true);
 s:=private_ficha.gravar(p_character_id,d,p_operacao,'transferencia');
 perform set_config('compendio.sintonia','',true);
 return private_ficha.resultado_item(s);
end $$;

create or replace function private_ficha.guarda_marcas() returns trigger language plpgsql security definer set search_path='' as $$
declare anterior jsonb:=case when tg_op='UPDATE' then private_ficha.lista(old.draft->'inventory') else '[]'::jsonb end;
begin
 if jsonb_typeof(new.draft->'inventory') is distinct from 'array' then return new; end if;
 if coalesce(current_setting('compendio.sintonia',true),'')<>'on' and exists(select 1 from jsonb_array_elements(new.draft->'inventory') n where n ? 'attuned') then
  new.draft:=jsonb_set(new.draft,'{inventory}',(select coalesce(jsonb_agg(case when n ? 'attuned' and not exists(select 1 from jsonb_array_elements(anterior) a
      where a->>'id'=n->>'id' and a->>'itemId'=n->>'itemId' and a->'attuned'='true'::jsonb) then n-'attuned' else n end order by o),'[]'::jsonb)
    from jsonb_array_elements(new.draft->'inventory') with ordinality t(n,o)));
 end if;
 if public.is_master(new.campaign_id) or private_ficha.tipo_operacao(new.character_id)='transferencia' then return new; end if;
 if exists(select 1 from jsonb_array_elements(new.draft->'inventory') n where n ? 'objectId' and not exists(select 1 from jsonb_array_elements(anterior) a
      where a->>'id'=n->>'id' and a->>'objectId'=n->>'objectId' and a->>'itemId'=n->>'itemId' and (n->>'quantity')::numeric<=(a->>'quantity')::numeric))
   or exists(select 1 from jsonb_array_elements(anterior) a join jsonb_array_elements(new.draft->'inventory') n on n->>'id'=a->>'id' where a ? 'objectId' and not n ? 'objectId')
  then raise exception 'item_nao_autorizado' using errcode='42501'; end if;
 -- 0054: só o mestre define ou muda sintonização, raridade e efeitos de um exemplar (transferências os carregam)
 if exists(select 1 from jsonb_array_elements(new.draft->'inventory') n left join jsonb_array_elements(anterior) a on a->>'id'=n->>'id' and a->>'itemId'=n->>'itemId'
      where (a is null and (n ? 'sintonia' or n ? 'raridade' or n ? 'efeitos'))
        or (a is not null and (n->'sintonia' is distinct from a->'sintonia' or n->'raridade' is distinct from a->'raridade' or n->'efeitos' is distinct from a->'efeitos')))
  then raise exception 'item_nao_autorizado' using errcode='42501'; end if;
 return new;
end $$;

create or replace function public.codex_item_props_capability() returns boolean language sql stable security definer set search_path='' as $$ select auth.uid() is not null $$;
revoke all on function public.codex_item_props_capability() from public,anon;
grant execute on function public.codex_item_props_capability() to authenticated;
commit;
