-- 0035: galerias de imagens por item do catálogo e aparência própria de cada exemplar. PROPOSTA, NÃO APLICADA. Requer 0027, 0028, 0033 e 0034.
-- Aditiva: reaproveita campaign_image_gallery (0034) com um tipo novo 'Item' e a coluna item_id. Nada é apagado nem reescrito.
--  * a galeria de um item é do mestre (como a dos documentos); o padrão do item é a is_default da linha (campaign_id, 'Item', item_id);
--  * a aparência do exemplar é a chave imageId (uuid de uma imagem da galeria) dentro do próprio item do inventário: pertence ao exemplar,
--    nunca altera o item do catálogo, e viaja junto em venda, entrega, depósito, loot e identificação (identificar só troca o itemId);
--  * quem não é mestre nunca lê a galeria nem os nomes das imagens: só recebe, por codex_item_images, a imagem de ids que já tem nas mãos
--    (o nome interno e o item de origem não saem do servidor, então uma aparência escolhida para um item não identificado nada revela);
--  * apagar uma imagem não reescreve inventários: o cliente trata um imageId sem imagem como "sem aparência própria".
begin;

alter table public.campaign_image_gallery add column item_id text check (item_id is null or (length(item_id) between 1 and 200 and item_id ~ '^[a-z0-9]+([.-][a-z0-9]+)*$'));
alter table public.campaign_image_gallery drop constraint campaign_image_gallery_tipo_check;
alter table public.campaign_image_gallery add constraint campaign_image_gallery_tipo_check
 check (tipo in ('Carta','Mapa','Livro','Diário encontrado','Documento','Item mágico','Artefato','Objeto relevante','Pista','Rumor','Segredo','Item'));
alter table public.campaign_image_gallery add constraint campaign_image_gallery_item_coerente check ((tipo='Item')=(item_id is not null));
drop index public.campaign_image_gallery_padrao;
create unique index campaign_image_gallery_padrao on public.campaign_image_gallery(campaign_id,tipo,coalesce(item_id,'')) where is_default;
create index campaign_image_gallery_item on public.campaign_image_gallery(campaign_id,item_id) where item_id is not null;

create function public.codex_item_gallery_capability() returns boolean language sql stable security invoker set search_path='' as $$ select true $$;
revoke all on function public.codex_item_gallery_capability() from public,anon;
grant execute on function public.codex_item_gallery_capability() to authenticated;

-- A lista do mestre passa a trazer o item de cada imagem.
create or replace function public.codex_gallery_list(p_campaign uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',g.id,'tipo',g.tipo,'itemId',g.item_id,'name',g.name,'image',g.image,'isDefault',g.is_default)) order by g.tipo,g.created_at) from public.campaign_image_gallery g where g.campaign_id=p_campaign),'[]'::jsonb);
end $$;

-- Sem limite por item; o teto de 600 imagens de item por campanha só protege o armazenamento.
create function public.codex_item_gallery_add(p_campaign uuid,p_item text,p_name text,p_image text,p_default boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare id_ uuid;
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 if (select count(*) from public.campaign_image_gallery where campaign_id=p_campaign and tipo='Item')>=600 then raise exception 'limite_de_imagens'; end if;
 insert into public.campaign_image_gallery(campaign_id,tipo,item_id,name,image) values(p_campaign,'Item',p_item,btrim(p_name),p_image) returning id into id_;
 if coalesce(p_default,false) then perform public.codex_item_gallery_default(p_campaign,p_item,id_); end if;
 return id_;
end $$;
revoke all on function public.codex_item_gallery_add(uuid,text,text,text,boolean) from public,anon;
grant execute on function public.codex_item_gallery_add(uuid,text,text,text,boolean) to authenticated;

-- Define (ou, com p_id nulo, retira) o padrão do item. Exemplares com imageId próprio não mudam.
create function public.codex_item_gallery_default(p_campaign uuid,p_item text,p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 update public.campaign_image_gallery set is_default=false where campaign_id=p_campaign and tipo='Item' and item_id=p_item and is_default;
 if p_id is null then return; end if;
 update public.campaign_image_gallery set is_default=true where id=p_id and campaign_id=p_campaign and tipo='Item' and item_id=p_item;
 if not found then raise exception 'imagem_indisponivel' using errcode='P0002'; end if;
end $$;
revoke all on function public.codex_item_gallery_default(uuid,text,uuid) from public,anon;
grant execute on function public.codex_item_gallery_default(uuid,text,uuid) to authenticated;

-- A exclusão de uma imagem de documento continua igual; a de item não mexe nos padrões dos outros itens.
create or replace function public.codex_gallery_remove(p_campaign uuid,p_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare g public.campaign_image_gallery;
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 select * into g from public.campaign_image_gallery where id=p_id and campaign_id=p_campaign for update;
 if not found then raise exception 'imagem_indisponivel' using errcode='P0002'; end if;
 if g.is_default and g.tipo<>'Item' then perform public.codex_gallery_default(p_campaign,g.tipo,null); end if;
 delete from public.campaign_image_gallery where id=p_id;
end $$;

-- Leitura dos membros: só as imagens pedidas por id (aparência do exemplar) e o padrão dos itens pedidos. Nunca nomes nem outros itens.
create function public.codex_item_images(p_campaign uuid,p_items text[],p_ids uuid[]) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_member(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 if coalesce(cardinality(p_items),0)>60 or coalesce(cardinality(p_ids),0)>60 then raise exception 'operacao_invalida' using errcode='23514'; end if;
 return coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',g.id,'itemId',case when g.is_default and g.item_id=any(coalesce(p_items,'{}')) then g.item_id end,'image',g.image)))
  from public.campaign_image_gallery g where g.campaign_id=p_campaign and g.tipo='Item'
   and (g.id=any(coalesce(p_ids,'{}')) or (g.is_default and g.item_id=any(coalesce(p_items,'{}'))))),'[]'::jsonb);
end $$;
revoke all on function public.codex_item_images(uuid,text[],uuid[]) from public,anon;
grant execute on function public.codex_item_images(uuid,text[],uuid[]) to authenticated;

-- ---------------------------------------------------------------- aparência do exemplar (imageId) no inventário
create or replace function public.codex_npc_inventory_check(p_items jsonb,p_coins jsonb) returns void language plpgsql immutable set search_path='' as $$
begin
 if p_items is null or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)>500 or octet_length(p_items::text)>200000
   or exists(select 1 from jsonb_array_elements(p_items) i where jsonb_typeof(i)<>'object'
      or exists(select 1 from jsonb_object_keys(i) k where k not in ('id','itemId','quantity','equipped','origin','customName','description','objectId','baseItemId','imageId'))
      or coalesce(length(i->>'id'),0) not between 1 and 80 or coalesce(i->>'itemId','') !~ '^[a-z0-9]+([.-][a-z0-9]+)*$' or length(i->>'itemId')>200
      or jsonb_typeof(i->'quantity') is distinct from 'number' or (i->>'quantity') !~ '^[0-9]{1,7}$' or (i->>'quantity')::int not between 1 and 1000000
      or (i ? 'imageId' and coalesce(i->>'imageId','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') or length(coalesce(i->>'customName',''))>120 or length(coalesce(i->>'description',''))>500)
   or (select count(distinct i->>'id') from jsonb_array_elements(p_items) i)<>jsonb_array_length(p_items)
   then raise exception 'inventario_invalido'; end if;
 if p_coins is null or jsonb_typeof(p_coins)<>'object' or exists(select 1 from jsonb_each(p_coins) c where c.key not in ('cp','sp','ep','gp','pp')
     or jsonb_typeof(c.value)<>'number' or (c.value#>>'{}') !~ '^[0-9]{1,9}$') then raise exception 'moedas_invalidas'; end if;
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
 saida:=(select jsonb_object_agg(k.key,k.value) from jsonb_each(item) k where k.key in ('id','itemId','customName','objectId','baseItemId','imageId') or (k.key='description' and para->>'tipo'<>'ficha'))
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
  item_id:=case when not oculto then p_definition_id else private_ficha.mascarar(p_campaign,p_definition_id,p_mask-'baseItemId'-'identificado'-'imageId') end;
  unidade:=jsonb_strip_nulls(jsonb_build_object('id',gen_random_uuid()::text,'itemId',item_id,'quantity',case when not oculto then p_quantity else 1 end,'equipped',false,'origin','acquired','baseItemId',base_id,'imageId',imagem));
  novos:=novos||jsonb_build_array(unidade);
 end loop;
 d:=jsonb_set(s.draft,'{inventory}',private_ficha.lista(s.draft->'inventory')||novos);
 d:=private_ficha.com_movimento(d,'Recebeu '||p_quantity||'× {item} do mestre',item_id);
 perform private_ficha.gravar(p_character,d,p_operation,'transferencia');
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
  base_item:=jsonb_strip_nulls(jsonb_build_object('equipped',false,'origin','acquired','baseItemId',coalesce(p_mask->>'baseItemId',saido->>'baseItemId'),'imageId',case when coalesce(p_mask->>'imageId',saido->>'imageId') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' and exists(select 1 from public.campaign_image_gallery g where g.id=coalesce(p_mask->>'imageId',saido->>'imageId')::uuid and g.campaign_id=p_campaign and g.tipo='Item') then coalesce(p_mask->>'imageId',saido->>'imageId') end,
    'customName',coalesce(saido->>'customName',case when saido is null and linha->>'itemId' is null then left(linha->>'nome',120) end)));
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

commit;

-- Reversão: supabase/rollback/0035_galerias_de_itens_down.sql
