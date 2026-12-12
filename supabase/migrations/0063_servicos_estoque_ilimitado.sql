-- 0063: serviços e estoque ilimitado. APLICADA em produção pelo ChatGPT, versão 20261212112453, confirmada pelo responsável. Não reaplicar. Requer 0062.
-- Aditiva: nenhum inventário existente é preenchido ou convertido automaticamente.
begin;
alter table public.codex_storages add column services jsonb not null default '[]'::jsonb,
 add column unlimited text[] not null default '{}';

create table private_ficha.commercial_common_items (item_id text primary key);
alter table private_ficha.commercial_common_items enable row level security;
revoke all on private_ficha.commercial_common_items from public,anon,authenticated;
insert into private_ficha.commercial_common_items(item_id) values ('abacus'),('acafrao'),('acid-vial'),('alchemists-fire-flask'),('alchemists-supplies'),('alms-box'),('amulet'),('anel-de-ouro'),('anel-de-prata'),('animal-feed-1-day'),('antitoxin-vial'),('arrow'),('backpack'),('bagpipes'),('ball-bearings-bag-of-1000'),('banquete'),('barding-breastplate'),('barding-chain-mail'),('barding-chain-shirt'),('barding-half-plate'),('barding-hide'),('barding-leather'),('barding-padded'),('barding-plate'),('barding-ring-mail'),('barding-scale-mail'),('barding-splint'),('barding-studded-leather'),('barrel'),('basket'),('battleaxe'),('bedroll'),('bell'),('bit-and-bridle'),('blanket'),('block-and-tackle'),('block-of-incense'),('blowgun'),('blowgun-needle'),('boi'),('book'),('bottle-glass'),('bracelete-de-ouro'),('breastplate'),('brewers-supplies'),('brincos'),('broche'),('bucket'),('burglars-pack'),('cabra'),('caixa-de-musica'),('calice-de-ouro'),('calice-de-prata'),('calligraphers-supplies'),('caltrops'),('camel'),('candle'),('canela'),('carne'),('carne-seca'),('carpenters-tools'),('carriage'),('cart'),('cartographers-tools'),('case-crossbow-bolt'),('case-map-or-scroll'),('censer'),('cerveja-caneca'),('cerveja-galao'),('chain-10-feet'),('chain-mail'),('chain-shirt'),('chalk-1-piece'),('chariot'),('chest'),('climbers-kit'),('clothes-common'),('clothes-costume'),('clothes-fine'),('clothes-travelers'),('club'),('cobblers-tools'),('cobre'),('colar-de-contas'),('colar-de-perolas'),('component-pouch'),('cooks-utensils'),('coroa'),('corrente-de-ouro'),('cravo'),('crossbow-bolt'),('crossbow-hand'),('crossbow-heavy'),('crossbow-light'),('crowbar'),('crystal'),('dagger'),('dart'),('diadema'),('dice-set'),('diplomats-pack'),('disguise-kit'),('doces'),('donkey'),('drum'),('dulcimer'),('dungeoneers-pack'),('elephant'),('emblem'),('entertainers-pack'),('ervas-e-incensos'),('estatueta'),('explorers-pack'),('farinha'),('ferro'),('fishing-tackle'),('flail'),('flask-or-tankard'),('flute'),('forgery-kit'),('frutas'),('frutas-secas'),('galinha'),('galley'),('gengibre'),('glaive'),('glassblowers-tools'),('grappling-hook'),('greataxe'),('greatclub'),('greatsword'),('halberd'),('half-plate-armor'),('hammer'),('hammer-sledge'),('handaxe'),('healers-kit'),('herbalism-kit'),('hide-armor'),('hidromel'),('holy-water-flask'),('horn'),('horse-draft'),('horse-riding'),('hourglass'),('hunting-trap'),('ink-1-ounce-bottle'),('ink-pen'),('javelin'),('jewelers-tools'),('jogo-tres-dragoes'),('jogo-xadrez-do-dragao'),('jug-or-pitcher'),('keelboat'),('ladder-10-foot'),('lamp'),('lance'),('lantern-bullseye'),('lantern-hooded'),('leather-armor'),('leatherworkers-tools'),('legumes'),('leite'),('light-hammer'),('linho'),('little-bag-of-sand'),('lock'),('lona'),('longbow'),('longship'),('longsword'),('lute'),('lyre'),('mace'),('magnifying-glass'),('manacles'),('masons-tools'),('mastiff'),('maul'),('mel'),('mess-kit'),('mirror-steel'),('morningstar'),('mule'),('navigators-tools'),('net'),('nozes'),('oil-flask'),('orb'),('ouro-bruto'),('ovelha'),('ovos'),('padded-armor'),('painters-supplies'),('pan-flute'),('pao'),('paper-one-sheet'),('parchment-one-sheet'),('peixe-salgado'),('perfume-vial'),('pick-miners'),('pike'),('pimenta'),('pintura'),('piton'),('plate-armor'),('playing-card-set'),('po-de-diamante'),('po-de-ouro'),('po-de-prata'),('po-de-rubi'),('poison-basic-vial'),('poisoners-kit'),('pole-10-foot'),('pony'),('porco'),('pot-iron'),('potters-tools'),('pouch'),('prata-bruta'),('priests-pack'),('pulseira-de-prata'),('quarterstaff'),('queijo'),('quiver'),('ram-portable'),('rapier'),('rations-1-day'),('refeicao-modesta'),('refeicao-pobre'),('reliquary'),('reliquia-antiga'),('ring-mail'),('robes'),('rod'),('rope-hempen-50-feet'),('rope-silk-50-feet'),('rowboat'),('sack'),('saddle-exotic'),('saddle-military'),('saddle-pack'),('saddle-riding'),('saddlebags'),('sailing-ship'),('sal'),('scale-mail'),('scale-merchants'),('scholars-pack'),('scimitar'),('sealing-wax'),('seda'),('shawm'),('shield'),('shortbow'),('shortsword'),('shovel'),('sickle'),('signal-whistle'),('signet-ring'),('sled'),('sling'),('sling-bullet'),('small-knife'),('smiths-tools'),('soap'),('spear'),('spellbook'),('spike-iron'),('splint-armor'),('sprig-of-mistletoe'),('spyglass'),('stabling-1-day'),('staff'),('string-10-feet'),('studded-leather-armor'),('suco'),('tapecaria'),('tecido-algodao'),('tent-two-person'),('thieves-tools'),('tinderbox'),('tinkers-tools'),('torch'),('totem'),('trident'),('trigo'),('vaca'),('vestments'),('vial'),('vinho-comum'),('vinho-fino'),('viol'),('wagon'),('wand'),('war-pick'),('warhammer'),('warhorse'),('warship'),('waterskin'),('weavers-tools'),('whetstone'),('whip'),('woodcarvers-tools'),('wooden-staff'),('yew-wand');

create function private_ficha.validar_comercio() returns trigger
language plpgsql security invoker set search_path='' as $$
declare servico_ jsonb;
begin
 if cardinality(new.unlimited)>500 then raise exception 'estoque_invalido'; end if;
 if new.kind<>'estoque' and (cardinality(new.unlimited)>0 or new.services<>'[]'::jsonb) then raise exception 'somente_comercio'; end if;
 -- Uma mercadoria removida deixa de ser ilimitada. Nenhum atributo é acrescentado ao exemplar transportado.
 new.unlimited:=array(select distinct id from unnest(new.unlimited) id where exists(select 1 from jsonb_array_elements(new.items) i where i->>'id'=id));
 if exists(select 1 from jsonb_array_elements(new.items) i where i->>'id'=any(new.unlimited) and
   (not exists(select 1 from private_ficha.commercial_common_items c where c.item_id=i->>'itemId')
    or i ?| array['proprio','objectId','baseItemId','raridade','efeitos','gasto','sintonia'])) then raise exception 'ilimitado_somente_mundano'; end if;
 if jsonb_typeof(new.services) is distinct from 'array' or jsonb_array_length(new.services)>100 or octet_length(new.services::text)>2000000 then raise exception 'servicos_invalidos'; end if;
 for servico_ in select * from jsonb_array_elements(new.services) loop
  if jsonb_typeof(servico_->'name') is distinct from 'string' or jsonb_typeof(servico_->'category') is distinct from 'string' or jsonb_typeof(servico_->'unit') is distinct from 'string' or jsonb_typeof(servico_->'id') is distinct from 'string' or jsonb_typeof(servico_)<>'object' or exists(select 1 from jsonb_object_keys(servico_) k where k not in ('id','catalogId','name','category','description','price','unit','image'))
   or coalesce(servico_->>'id','') !~ '^[a-z0-9-]{1,80}$' or length(btrim(coalesce(servico_->>'name',''))) not between 1 and 120
   or length(btrim(coalesce(servico_->>'category',''))) not between 1 and 80 or length(btrim(coalesce(servico_->>'unit',''))) not between 1 and 80
   or length(coalesce(servico_->>'description',''))>8000 or length(coalesce(servico_->>'catalogId',''))>200
   or (servico_ ? 'image' and (jsonb_typeof(servico_->'image')<>'string' or length(servico_->>'image')>1500000 or servico_->>'image' !~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$'))
   or jsonb_typeof(servico_->'price') is distinct from 'object' or jsonb_typeof(servico_->'price'->'v') is distinct from 'number'
   or coalesce(servico_->'price'->>'v','') !~ '^[0-9]{1,9}$' or coalesce(servico_->'price'->>'u','') not in ('cp','sp','ep','gp','pp') then raise exception 'servicos_invalidos'; end if;
 end loop;
 if (select count(distinct s->>'id') from jsonb_array_elements(new.services) s)<>jsonb_array_length(new.services) then raise exception 'servicos_invalidos'; end if;
 return new;
end $$;
revoke all on function private_ficha.validar_comercio() from public,anon,authenticated;
create trigger validar_comercio before insert or update on public.codex_storages for each row execute function private_ficha.validar_comercio();

create function public.codex_services_capability() returns boolean language sql stable security invoker set search_path='' as $$select true$$;

create function public.codex_commercial_content(p_campaign uuid,p_storage uuid,p_version int,p_services jsonb,p_unlimited text[]) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform private_ficha.mestre(p_campaign);
 if p_services is null or p_unlimited is null then raise exception 'servicos_invalidos'; end if;
 update public.codex_storages set services=p_services,unlimited=p_unlimited,version=version+1,updated_at=now()
 where id=p_storage and campaign_id=p_campaign and kind='estoque' and version=p_version;
 if not found then raise exception 'conflito_de_versao'; end if;
end $$;

-- Criação e importação atômicas: falha não deixa um comércio parcialmente preenchido.
create function public.codex_commercial_create(p_campaign uuid,p_note uuid,p_name text,p_location uuid,p_items jsonb,p_prices jsonb,p_services jsonb,p_unlimited text[],p_image text) returns uuid
language plpgsql security definer set search_path='' as $$
declare id_ uuid;
begin
 perform private_ficha.mestre(p_campaign);
 id_:=public.codex_storage_save(p_campaign,null,p_note,p_name,'estoque',p_location);
 perform public.codex_storage_content(p_campaign,id_,1,p_items,'{}'::jsonb,p_prices);
 perform public.codex_commercial_content(p_campaign,id_,2,p_services,p_unlimited);
 if p_image is not null then perform public.codex_storage_image(p_campaign,id_,p_image); end if;
 return id_;
end $$;

-- p_lines: [{character,quantity}]. Preço negociado vale apenas para esta cobrança.
create function public.codex_service_charge(p_campaign uuid,p_storage uuid,p_version int,p_service text,p_price jsonb,p_lines jsonb,p_operation uuid) returns void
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
 titular:=coalesce(d.note_id,d.id); moeda:=p_price->>'u';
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
  perform private_ficha.guardar(alvo,g->>'tipo',g->'items',private_ficha.pagar(g->'coins',valor,moeda),md5(p_operation::text||alvo::text)::uuid,'Serviço: '||left((select s->>'name' from jsonb_array_elements(d.services) s where s->>'id'=p_service),120),null);
  total:=total+valor;
 end loop;
 g:=private_ficha.guardador(p_campaign,titular);
 perform private_ficha.guardar(titular,g->>'tipo',g->'items',public.codex_npc_coins(g->'coins',jsonb_build_object(moeda,total)),md5(p_operation::text||':credito')::uuid,null,null);
 update public.codex_storages set version=version+1,updated_at=now() where id=d.id;
end $$;

revoke all on function public.codex_services_capability(),public.codex_commercial_content(uuid,uuid,int,jsonb,text[]),
 public.codex_commercial_create(uuid,uuid,text,uuid,jsonb,jsonb,jsonb,text[],text),public.codex_service_charge(uuid,uuid,int,text,jsonb,jsonb,uuid) from public,anon;
grant execute on function public.codex_services_capability(),public.codex_commercial_content(uuid,uuid,int,jsonb,text[]),
 public.codex_commercial_create(uuid,uuid,text,uuid,jsonb,jsonb,jsonb,text[],text),public.codex_service_charge(uuid,uuid,int,text,jsonb,jsonb,uuid) to authenticated;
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
 if p_item=any(r.unlimited) then raise exception 'ilimitado_exige_venda'; end if;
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
commit;
