-- 0052 (PROPOSTA, não aplicada): itens criados pelo jogador não perdem categoria, peso, valor, imagem e descrição ao passar por
-- depósitos e comércio. Redefine `codex_npc_inventory_check` e `codex_trade` (versões da 0035) só para conservar a chave `proprio`.
-- Aditiva: nenhuma tabela, coluna ou registro é alterado. Criar, editar e transferir entre personagens já funciona sem ela.
begin;
create or replace function public.codex_npc_inventory_check(p_items jsonb,p_coins jsonb) returns void language plpgsql immutable set search_path='' as $$
begin
 if p_items is null or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)>500 or octet_length(p_items::text)>1000000
   or exists(select 1 from jsonb_array_elements(p_items) i where jsonb_typeof(i)<>'object'
      or exists(select 1 from jsonb_object_keys(i) k where k not in ('id','itemId','quantity','equipped','origin','customName','description','objectId','baseItemId','imageId','proprio'))
      or (i ? 'proprio' and (jsonb_typeof(i->'proprio') <> 'object' or octet_length((i->'proprio')::text) > 70000))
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
 saida:=(select jsonb_object_agg(k.key,k.value) from jsonb_each(item) k where k.key in ('id','itemId','customName','objectId','baseItemId','imageId','proprio') or (k.key='description' and (para->>'tipo'<>'ficha' or item ? 'proprio')))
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
commit;
