-- 0025: inventário e moedas de NPC, independentes da ficha técnica e do modelo do Bestiário.
-- PROPOSTA, NÃO APLICADA. Depende da 0024 (já aplicada: não reaplicar). Aplicar só com autorização expressa do responsável.
-- Aditiva: uma tabela nova e funções novas; nada existente é alterado. Só o mestre lê e escreve; toda escrita passa pelas funções.
begin;

create table public.codex_npc_inventory (
 note_id uuid primary key references public.notes(id) on delete cascade,
 campaign_id uuid not null references public.campaigns(id) on delete cascade,
 items jsonb not null default '[]'::jsonb check (jsonb_typeof(items)='array'),
 coins jsonb not null default '{}'::jsonb check (jsonb_typeof(coins)='object'),
 version int not null default 1,
 operations text[] not null default '{}',
 updated_at timestamptz not null default now()
);
alter table public.codex_npc_inventory enable row level security;
revoke all on public.codex_npc_inventory from public,anon,authenticated;
grant select on public.codex_npc_inventory to authenticated;
create policy codex_npc_inventory_mestre on public.codex_npc_inventory for select to authenticated using (public.is_master(campaign_id));

create function public.codex_npc_inventory_capability() returns boolean language sql stable security invoker set search_path='' as $$ select true $$;
revoke all on function public.codex_npc_inventory_capability() from public,anon;
grant execute on function public.codex_npc_inventory_capability() to authenticated;

create function public.codex_npc_inventory_check(p_items jsonb,p_coins jsonb) returns void language plpgsql immutable set search_path='' as $$
begin
 if p_items is null or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)>200 or octet_length(p_items::text)>60000
   or exists(select 1 from jsonb_array_elements(p_items) i where jsonb_typeof(i)<>'object'
      or exists(select 1 from jsonb_object_keys(i) k where k not in ('id','itemId','quantity','equipped','origin','customName','description'))
      or coalesce(length(i->>'id'),0) not between 1 and 80 or coalesce(i->>'itemId','') !~ '^[a-z0-9]+([.-][a-z0-9]+)*$' or length(i->>'itemId')>200
      or jsonb_typeof(i->'quantity') is distinct from 'number' or (i->>'quantity') !~ '^[0-9]{1,4}$' or (i->>'quantity')::int<1
      or length(coalesce(i->>'customName',''))>120 or length(coalesce(i->>'description',''))>500)
   or (select count(distinct i->>'id') from jsonb_array_elements(p_items) i)<>jsonb_array_length(p_items)
   then raise exception 'inventario_invalido'; end if;
 if p_coins is null or jsonb_typeof(p_coins)<>'object' or exists(select 1 from jsonb_each(p_coins) c where c.key not in ('cp','sp','ep','gp','pp')
     or jsonb_typeof(c.value)<>'number' or (c.value#>>'{}') !~ '^[0-9]{1,9}$') then raise exception 'moedas_invalidas'; end if;
end $$;
revoke all on function public.codex_npc_inventory_check(jsonb,jsonb) from public,anon,authenticated;

-- Linha travada do NPC (criada vazia quando ainda não existe). Só o mestre, só NPC ativo desta campanha.
create function public.codex_npc_inventory_row(p_campaign uuid,p_note uuid) returns public.codex_npc_inventory
language plpgsql security definer set search_path='' as $$
declare r public.codex_npc_inventory;
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 if not exists(select 1 from public.campaign_codex c where c.id=p_note and c.campaign_id=p_campaign and c.category='npc' and c.deleted_at is null) then raise exception 'npc_indisponivel' using errcode='P0002'; end if;
 insert into public.codex_npc_inventory(note_id,campaign_id,version) values(p_note,p_campaign,0) on conflict (note_id) do nothing;
 select * into r from public.codex_npc_inventory where note_id=p_note and campaign_id=p_campaign for update;
 return r;
end $$;
revoke all on function public.codex_npc_inventory_row(uuid,uuid) from public,anon,authenticated;

create function public.codex_npc_inventory_result(p_note uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('items',items,'coins',coins,'version',version) from public.codex_npc_inventory where note_id=p_note
$$;
revoke all on function public.codex_npc_inventory_result(uuid) from public,anon,authenticated;

-- Edição pelo mestre, com versão: uma tela desatualizada não sobrescreve o que outra gravou (ou o que o loot retirou).
create function public.codex_npc_inventory_save(p_campaign uuid,p_note uuid,p_version int,p_items jsonb,p_coins jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.codex_npc_inventory;
begin
 r:=public.codex_npc_inventory_row(p_campaign,p_note);
 if p_version is distinct from r.version then raise exception 'conflito_de_versao'; end if;
 perform public.codex_npc_inventory_check(p_items,p_coins);
 update public.codex_npc_inventory set items=p_items,coins=p_coins,version=version+1,updated_at=now() where note_id=p_note;
 return public.codex_npc_inventory_result(p_note);
end $$;
revoke all on function public.codex_npc_inventory_save(uuid,uuid,int,jsonb,jsonb) from public,anon;
grant execute on function public.codex_npc_inventory_save(uuid,uuid,int,jsonb,jsonb) to authenticated;

-- Retira um item (parte ou tudo) ou moedas: é o que a coleta de loot usa. A mesma operação repetida não retira de novo.
-- Com p_character, o que sai entra na ficha do personagem na mesma transação (não há duplicação nem sumiço).
create function public.codex_npc_inventory_take(p_campaign uuid,p_note uuid,p_item text,p_coin text,p_quantity int,p_operation uuid,p_character uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.codex_npc_inventory; item jsonb; tem int; saida jsonb; s public.character_sheets; d jsonb; texto text; ident text;
begin
 r:=public.codex_npc_inventory_row(p_campaign,p_note);
 if p_operation is null or p_quantity is null or p_quantity<1 or (p_item is null)=(p_coin is null) then raise exception 'operacao_invalida' using errcode='23514'; end if;
 if p_operation::text=any(r.operations) then return public.codex_npc_inventory_result(p_note); end if;
 if p_character is not null then
  select * into s from public.character_sheets c where c.character_id=p_character and c.campaign_id=p_campaign and c.character_id<>p_note for update;
  if not found then raise exception 'destino_invalido' using errcode='P0002'; end if;
  d:=s.draft;
 end if;
 if p_item is not null then
  select e into item from jsonb_array_elements(r.items) e where e->>'id'=p_item;
  tem:=(item->>'quantity')::int;
  if item is null or tem<p_quantity then raise exception 'quantidade_insuficiente'; end if;
  update public.codex_npc_inventory set items=coalesce((select jsonb_agg(case when e->>'id'=p_item then e||jsonb_build_object('quantity',tem-p_quantity) else e end order by n)
      from jsonb_array_elements(r.items) with ordinality t(e,n) where not (e->>'id'=p_item and tem=p_quantity)),'[]'::jsonb) where note_id=p_note;
  if p_character is not null then
   ident:=item->>'itemId';
   saida:=(item-'description')||jsonb_build_object('id',gen_random_uuid()::text,'quantity',p_quantity,'equipped',false,'origin','acquired');
   d:=jsonb_set(d,'{inventory}',private_ficha.lista(d->'inventory')||jsonb_build_array(saida));
   texto:='Recebeu '||p_quantity||'× {item} do mestre';
  end if;
 else
  if p_coin not in ('cp','sp','ep','gp','pp') then raise exception 'moedas_invalidas'; end if;
  tem:=coalesce((r.coins->>p_coin)::int,0);
  if tem<p_quantity then raise exception 'quantidade_insuficiente'; end if;
  update public.codex_npc_inventory set coins=r.coins||jsonb_build_object(p_coin,tem-p_quantity) where note_id=p_note;
  if p_character is not null then
   d:=jsonb_set(d,'{currency}',coalesce(d->'currency','{}'::jsonb)||jsonb_build_object(p_coin,coalesce((d#>>array['currency',p_coin])::int,0)+p_quantity));
  end if;
 end if;
 if p_character is not null then
  if texto is not null then d:=private_ficha.com_movimento(d,texto,ident); end if;
  perform private_ficha.gravar(p_character,d,p_operation,'transferencia');
 end if;
 update public.codex_npc_inventory set version=version+1,operations=(array_append(operations,p_operation::text))[greatest(1,cardinality(operations)-48):],updated_at=now() where note_id=p_note;
 return public.codex_npc_inventory_result(p_note);
end $$;
revoke all on function public.codex_npc_inventory_take(uuid,uuid,text,text,int,uuid,uuid) from public,anon;
grant execute on function public.codex_npc_inventory_take(uuid,uuid,text,text,int,uuid,uuid) to authenticated;

commit;

-- Reversão: supabase/rollback/0025_inventario_npc_down.sql
