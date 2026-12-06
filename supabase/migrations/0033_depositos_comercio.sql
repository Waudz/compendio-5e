-- 0033: depósitos e estoque de NPC, preços e comércio atômico. PROPOSTA, NÃO APLICADA. Requer a 0025 e a 0027.
-- Aditiva: duas tabelas e funções novas; nada existente é alterado. Só o mestre lê e escreve; toda escrita passa pelas funções.
begin;

create table public.codex_storages (
 id uuid primary key default gen_random_uuid(),
 campaign_id uuid not null references public.campaigns(id) on delete cascade,
 note_id uuid references public.notes(id) on delete cascade,          -- dono (NPC); nulo: recipiente sem dono
 name text not null check (length(btrim(name)) between 1 and 80),
 kind text not null default 'deposito' check (kind in ('deposito','estoque')),
 location_id uuid references public.notes(id) on delete set null,
 items jsonb not null default '[]'::jsonb check (jsonb_typeof(items)='array'),
 coins jsonb not null default '{}'::jsonb check (jsonb_typeof(coins)='object'),
 prices jsonb not null default '{}'::jsonb check (jsonb_typeof(prices)='object' and octet_length(prices::text)<=40000),  -- id do item -> {v,u}
 version int not null default 1,
 updated_at timestamptz not null default now()
);
create index codex_storages_dono on public.codex_storages(campaign_id,note_id);
create table public.codex_trades (
 operation uuid primary key,
 campaign_id uuid not null references public.campaigns(id) on delete cascade,
 created_at timestamptz not null default now()
);
alter table public.codex_storages enable row level security;
alter table public.codex_trades enable row level security;
revoke all on public.codex_storages,public.codex_trades from public,anon,authenticated;
grant select on public.codex_storages to authenticated;
create policy codex_storages_mestre on public.codex_storages for select to authenticated using (public.is_master(campaign_id));

create function public.codex_trade_capability() returns boolean language sql stable security invoker set search_path='' as $$ select true $$;
revoke all on function public.codex_trade_capability() from public,anon;
grant execute on function public.codex_trade_capability() to authenticated;

create function private_ficha.mestre(p_campaign uuid) returns void language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
end $$;
revoke all on function private_ficha.mestre(uuid) from public,anon,authenticated;

-- Cria (p_storage nulo) ou renomeia/religa um depósito.
create function public.codex_storage_save(p_campaign uuid,p_storage uuid,p_note uuid,p_name text,p_kind text,p_location uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare id_ uuid;
begin
 perform private_ficha.mestre(p_campaign);
 if p_note is not null and not exists(select 1 from public.campaign_codex c where c.id=p_note and c.campaign_id=p_campaign and c.category='npc' and c.deleted_at is null) then raise exception 'npc_indisponivel' using errcode='P0002'; end if;
 if p_location is not null and not exists(select 1 from public.campaign_codex c where c.id=p_location and c.campaign_id=p_campaign and c.category='location' and c.deleted_at is null) then raise exception 'local_indisponivel' using errcode='P0002'; end if;
 if p_storage is null then
  if (select count(*) from public.codex_storages where campaign_id=p_campaign)>=300 then raise exception 'limite_de_depositos'; end if;
  insert into public.codex_storages(campaign_id,note_id,name,kind,location_id) values(p_campaign,p_note,btrim(p_name),p_kind,p_location) returning id into id_;
 else
  update public.codex_storages set name=btrim(p_name),kind=p_kind,location_id=p_location,version=version+1,updated_at=now()
   where id=p_storage and campaign_id=p_campaign returning id into id_;
  if id_ is null then raise exception 'deposito_indisponivel' using errcode='P0002'; end if;
 end if;
 return id_;
end $$;
revoke all on function public.codex_storage_save(uuid,uuid,uuid,text,text,uuid) from public,anon;
grant execute on function public.codex_storage_save(uuid,uuid,uuid,text,text,uuid) to authenticated;

create function public.codex_storage_content(p_campaign uuid,p_storage uuid,p_version int,p_items jsonb,p_coins jsonb,p_prices jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare r public.codex_storages;
begin
 perform private_ficha.mestre(p_campaign);
 select * into r from public.codex_storages where id=p_storage and campaign_id=p_campaign for update;
 if not found then raise exception 'deposito_indisponivel' using errcode='P0002'; end if;
 if r.version is distinct from p_version then raise exception 'conflito_de_versao'; end if;
 perform public.codex_npc_inventory_check(p_items,p_coins);
 if p_prices is null or jsonb_typeof(p_prices)<>'object' or exists(select 1 from jsonb_each(p_prices) p where jsonb_typeof(p.value)<>'object'
    or jsonb_typeof(p.value->'v') is distinct from 'number' or (p.value->>'v') !~ '^[0-9]{1,9}$' or coalesce(p.value->>'u','') not in ('cp','sp','ep','gp','pp')) then raise exception 'preco_invalido'; end if;
 -- preço de item que saiu não fica guardado
 update public.codex_storages set items=p_items,coins=p_coins,
   prices=coalesce((select jsonb_object_agg(p.key,p.value) from jsonb_each(p_prices) p where exists(select 1 from jsonb_array_elements(p_items) i where i->>'id'=p.key)),'{}'::jsonb),
   version=version+1,updated_at=now() where id=p_storage;
end $$;
revoke all on function public.codex_storage_content(uuid,uuid,int,jsonb,jsonb,jsonb) from public,anon;
grant execute on function public.codex_storage_content(uuid,uuid,int,jsonb,jsonb,jsonb) to authenticated;

create function public.codex_storage_remove(p_campaign uuid,p_storage uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 perform private_ficha.mestre(p_campaign);
 if exists(select 1 from public.codex_storages s where s.id=p_storage and s.campaign_id=p_campaign
    and (jsonb_array_length(s.items)>0 or exists(select 1 from jsonb_each_text(s.coins) c where c.value<>'0'))) then raise exception 'deposito_com_conteudo'; end if;
 delete from public.codex_storages where id=p_storage and campaign_id=p_campaign;
end $$;
revoke all on function public.codex_storage_remove(uuid,uuid) from public,anon;
grant execute on function public.codex_storage_remove(uuid,uuid) to authenticated;

/* Quem guarda: um depósito, uma ficha (aventureiro ou NPC com ficha de personagem) ou o inventário próprio de um NPC.
   Trava a linha e devolve itens, moedas e o dono do dinheiro. */
create function private_ficha.guardador(p_campaign uuid,p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare d public.codex_storages; s public.character_sheets; n public.codex_npc_inventory;
begin
 select * into d from public.codex_storages where id=p_id and campaign_id=p_campaign for update;
 if found then return jsonb_build_object('tipo','deposito','items',d.items,'coins',d.coins,'dono',coalesce(d.note_id,d.id),'prices',d.prices); end if;
 select * into s from public.character_sheets where character_id=p_id and campaign_id=p_campaign for update;
 if found then return jsonb_build_object('tipo','ficha','items',private_ficha.lista(s.draft->'inventory'),'coins',public.codex_npc_coins(s.draft->'currency','{}'::jsonb),'dono',p_id); end if;
 n:=public.codex_npc_inventory_row(p_campaign,p_id);
 return jsonb_build_object('tipo','npc','items',n.items,'coins',n.coins,'dono',p_id);
end $$;
revoke all on function private_ficha.guardador(uuid,uuid) from public,anon,authenticated;

create function public.codex_holder(p_campaign uuid,p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare r jsonb;
begin
 perform private_ficha.mestre(p_campaign);
 r:=private_ficha.guardador(p_campaign,p_id);
 return jsonb_build_object('items',r->'items','coins',r->'coins');
end $$;
revoke all on function public.codex_holder(uuid,uuid) from public,anon;
grant execute on function public.codex_holder(uuid,uuid) to authenticated;

-- Grava itens e moedas de um guardador já travado nesta transação.
create function private_ficha.guardar(p_id uuid,p_tipo text,p_items jsonb,p_coins jsonb,p_operation uuid,p_movimento text,p_item text) returns void
language plpgsql security definer set search_path='' as $$
declare d jsonb;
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
  d:=jsonb_set(jsonb_set(d,'{inventory}',p_items),'{currency}',coalesce(d->'currency','{}'::jsonb)||'{"cp":0,"sp":0,"ep":0,"gp":0,"pp":0}'::jsonb||p_coins);
  if p_movimento is not null then d:=private_ficha.com_movimento(d,p_movimento,p_item); end if;
  perform private_ficha.gravar(p_id,d,p_operation,'transferencia');
 end if;
end $$;
revoke all on function private_ficha.guardar(uuid,text,jsonb,jsonb,uuid,text,text) from public,anon,authenticated;

/* Paga um valor: usa a moeda do preço quando há o bastante; senão converte a carteira e devolve o troco em po, pp e pc. */
create function private_ficha.pagar(p_coins jsonb,p_valor bigint,p_moeda text) returns jsonb language plpgsql immutable set search_path='' as $$
declare taxa jsonb:='{"cp":1,"sp":10,"ep":50,"gp":100,"pp":1000}'; tem bigint:=coalesce((p_coins->>p_moeda)::bigint,0); total bigint:=0; k text;
begin
 if tem>=p_valor then return p_coins||jsonb_build_object(p_moeda,tem-p_valor); end if;
 foreach k in array array['cp','sp','ep','gp','pp'] loop total:=total+coalesce((p_coins->>k)::bigint,0)*(taxa->>k)::bigint; end loop;
 total:=total-p_valor*(taxa->>p_moeda)::bigint;
 if total<0 then raise exception 'moedas_insuficientes'; end if;
 return jsonb_build_object('gp',total/100,'sp',(total%100)/10,'cp',total%10);
end $$;
revoke all on function private_ficha.pagar(jsonb,bigint,text) from public,anon,authenticated;

/* Venda, compra, doação e mudança de depósito: item e dinheiro mudam juntos ou nada muda.
   p_price é o preço UNITÁRIO negociado (nulo: sem pagamento); o preço do estoque não muda. Quem recebe o item paga. */
create function public.codex_trade(p_campaign uuid,p_from uuid,p_to uuid,p_item text,p_quantity int,p_price jsonb,p_operation uuid) returns void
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
 saida:=(select jsonb_object_agg(k.key,k.value) from jsonb_each(item) k where k.key in ('id','itemId','customName','objectId','baseItemId') or (k.key='description' and para->>'tipo'<>'ficha'))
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
revoke all on function public.codex_trade(uuid,uuid,uuid,text,int,jsonb,uuid) from public,anon;
grant execute on function public.codex_trade(uuid,uuid,uuid,text,int,jsonb,uuid) to authenticated;

commit;

-- Reversão: supabase/rollback/0033_depositos_comercio_down.sql
