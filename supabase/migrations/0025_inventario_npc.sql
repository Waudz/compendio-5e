-- 0025: inventário e moedas de NPC, independentes da ficha técnica e do modelo do Bestiário.
-- PROPOSTA, NÃO APLICADA. Depende da 0024 (já aplicada: não reaplicar). Aplicar só com autorização expressa do responsável.
-- Aditiva: uma tabela nova e funções novas; nada existente é alterado. Só o mestre lê e escreve; toda escrita passa pelas funções.
-- Integridade: (a) a troca de ficha leva itens e moedas na MESMA transação; (b) a coleta de loot retira do NPC e grava a recompensa no
-- encontro na MESMA transação. Não existe retirada sem destino. Usa (sem alterar) codex_npc_sheet_set (0022), campaign_encounters
-- (0010) e private_ficha (0013/0014): conferir antes com supabase/preflight/0025_conferir.sql.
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
 if p_items is null or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)>500 or octet_length(p_items::text)>200000
   or exists(select 1 from jsonb_array_elements(p_items) i where jsonb_typeof(i)<>'object'
      or exists(select 1 from jsonb_object_keys(i) k where k not in ('id','itemId','quantity','equipped','origin','customName','description'))
      or coalesce(length(i->>'id'),0) not between 1 and 80 or coalesce(i->>'itemId','') !~ '^[a-z0-9]+([.-][a-z0-9]+)*$' or length(i->>'itemId')>200
      or jsonb_typeof(i->'quantity') is distinct from 'number' or (i->>'quantity') !~ '^[0-9]{1,7}$' or (i->>'quantity')::int not between 1 and 1000000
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

-- Auxiliares internos (sem acesso pela API).
create function public.codex_npc_inventory_remove(p_note uuid,r public.codex_npc_inventory,p_item text,p_coin text,p_quantity int) returns void
language plpgsql security definer set search_path='' as $$
declare tem int;
begin
 if p_item is not null then
  select (e->>'quantity')::int into tem from jsonb_array_elements(r.items) e where e->>'id'=p_item;
  if tem is null or tem<p_quantity then raise exception 'quantidade_insuficiente'; end if;
  update public.codex_npc_inventory set items=coalesce((select jsonb_agg(case when e->>'id'=p_item then e||jsonb_build_object('quantity',tem-p_quantity) else e end order by n)
      from jsonb_array_elements(r.items) with ordinality t(e,n) where not (e->>'id'=p_item and tem=p_quantity)),'[]'::jsonb) where note_id=p_note;
 else
  if p_coin not in ('cp','sp','ep','gp','pp') then raise exception 'moedas_invalidas'; end if;
  tem:=coalesce((r.coins->>p_coin)::int,0);
  if tem<p_quantity then raise exception 'quantidade_insuficiente'; end if;
  update public.codex_npc_inventory set coins=r.coins||jsonb_build_object(p_coin,tem-p_quantity) where note_id=p_note;
 end if;
end $$;
revoke all on function public.codex_npc_inventory_remove(uuid,public.codex_npc_inventory,text,text,int) from public,anon,authenticated;

create function public.codex_npc_inventory_done(p_note uuid,p_operation uuid) returns void language sql security definer set search_path='' as $$
 update public.codex_npc_inventory set version=version+1,operations=(array_append(operations,p_operation::text))[greatest(1,cardinality(operations)-48):],updated_at=now() where note_id=p_note
$$;
revoke all on function public.codex_npc_inventory_done(uuid,uuid) from public,anon,authenticated;

-- Soma duas carteiras (só as moedas conhecidas; valores ausentes ou não numéricos contam zero).
create function public.codex_npc_coins(a jsonb,b jsonb) returns jsonb language sql immutable set search_path='' as $$
 select coalesce(jsonb_object_agg(k,total) filter (where total>0),'{}'::jsonb) from (
  select k,(case when jsonb_typeof(a->k)='number' then trunc((a->>k)::numeric) else 0 end)+(case when jsonb_typeof(b->k)='number' then trunc((b->>k)::numeric) else 0 end) as total
  from unnest(array['cp','sp','ep','gp','pp']) k) s
$$;
revoke all on function public.codex_npc_coins(jsonb,jsonb) from public,anon,authenticated;

-- Junta duas listas de itens; um identificador repetido ganha outro, para nenhum item substituir o outro.
create function public.codex_npc_merge_items(a jsonb,b jsonb) returns jsonb language sql volatile set search_path='' as $$
 select coalesce(a,'[]'::jsonb)||coalesce((select jsonb_agg(case when exists(select 1 from jsonb_array_elements(coalesce(a,'[]'::jsonb)) x where x->>'id'=e->>'id') then e||jsonb_build_object('id',gen_random_uuid()::text) else e end order by n)
   from jsonb_array_elements(coalesce(b,'[]'::jsonb)) with ordinality t(e,n)),'[]'::jsonb)
$$;
revoke all on function public.codex_npc_merge_items(jsonb,jsonb) from public,anon,authenticated;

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

-- Entrega a um personagem: o que sai do NPC entra na ficha na mesma transação. A mesma operação repetida não entrega de novo.
-- Não há retirada sem destino (excluir um item é uma edição, em codex_npc_inventory_save).
create function public.codex_npc_inventory_take(p_campaign uuid,p_note uuid,p_item text,p_coin text,p_quantity int,p_operation uuid,p_character uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.codex_npc_inventory; item jsonb; tem int; saida jsonb; s public.character_sheets; d jsonb; texto text; ident text;
begin
 r:=public.codex_npc_inventory_row(p_campaign,p_note);
 if p_operation is null or p_quantity is null or p_quantity<1 or (p_item is null)=(p_coin is null) or p_character is null then raise exception 'operacao_invalida' using errcode='23514'; end if;
 if p_operation::text=any(r.operations) then return public.codex_npc_inventory_result(p_note); end if;
 select * into s from public.character_sheets c where c.character_id=p_character and c.campaign_id=p_campaign and c.character_id<>p_note for update;
 if not found then raise exception 'destino_invalido' using errcode='P0002'; end if;
 d:=s.draft;
 perform public.codex_npc_inventory_remove(p_note,r,p_item,p_coin,p_quantity);
 if p_item is not null then
  select e into item from jsonb_array_elements(r.items) e where e->>'id'=p_item;
  ident:=item->>'itemId';
  saida:=(item-'description')||jsonb_build_object('id',gen_random_uuid()::text,'quantity',p_quantity,'equipped',false,'origin','acquired');
  d:=jsonb_set(d,'{inventory}',private_ficha.lista(d->'inventory')||jsonb_build_array(saida));
  d:=private_ficha.com_movimento(d,'Recebeu '||p_quantity||'× {item} do mestre',ident);
 else
  d:=jsonb_set(d,'{currency}',coalesce(d->'currency','{}'::jsonb)||jsonb_build_object(p_coin,coalesce((d#>>array['currency',p_coin])::int,0)+p_quantity));
 end if;
 perform private_ficha.gravar(p_character,d,p_operation,'transferencia');
 perform public.codex_npc_inventory_done(p_note,p_operation);
 return public.codex_npc_inventory_result(p_note);
end $$;
revoke all on function public.codex_npc_inventory_take(uuid,uuid,text,text,int,uuid,uuid) from public,anon;
grant execute on function public.codex_npc_inventory_take(uuid,uuid,text,text,int,uuid,uuid) to authenticated;

-- Coleta de loot: retira do NPC E acrescenta a recompensa (id = operação) ao encontro, ou nada acontece.
-- p_encounter_version é a versão dos encontros que a tela conhece: se outra gravação veio antes, a coleta é recusada inteira.
create function public.codex_npc_loot_collect(p_campaign uuid,p_note uuid,p_item text,p_coin text,p_quantity int,p_operation uuid,p_encounter text,p_encounter_version bigint,p_name text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.codex_npc_inventory; enc public.campaign_encounters; posicao int; item jsonb; nome text; npc text; premio jsonb; lista jsonb;
begin
 r:=public.codex_npc_inventory_row(p_campaign,p_note);
 if p_operation is null or p_quantity is null or p_quantity not between 1 and 9999 or (p_item is null)=(p_coin is null) or coalesce(p_encounter,'')='' then raise exception 'operacao_invalida' using errcode='23514'; end if;
 select * into enc from public.campaign_encounters e where e.campaign_id=p_campaign for update;
 if not found then raise exception 'encontro_indisponivel' using errcode='P0002'; end if;
 -- repetição (resposta perdida): a primeira execução gravou as duas coisas juntas; nada muda agora
 if p_operation::text=any(r.operations) then return public.codex_npc_inventory_result(p_note)||jsonb_build_object('encounterVersion',enc.version); end if;
 if enc.version is distinct from p_encounter_version then raise exception 'conflito_de_encontro'; end if;
 select t.n-1 into posicao from jsonb_array_elements(enc.state->'encontros') with ordinality t(e,n) where t.e->>'id'=p_encounter;
 if posicao is null then raise exception 'encontro_indisponivel' using errcode='P0002'; end if;
 if p_item is not null then
  select e into item from jsonb_array_elements(r.items) e where e->>'id'=p_item;
 end if;
 perform public.codex_npc_inventory_remove(p_note,r,p_item,p_coin,p_quantity);
 nome:=left(btrim(coalesce(nullif(item->>'customName',''),nullif(btrim(coalesce(p_name,'')),''),item->>'itemId',p_coin)),80);
 select n.title into npc from public.notes n where n.id=p_note;
 premio:=jsonb_strip_nulls(jsonb_build_object('id',p_operation::text,'nome',nome,'quantidade',p_quantity,'itemId',item->>'itemId',
   'moeda',case when p_coin in ('cp','sp','gp') then p_coin end,'descricao',left('Coletado de '||npc,300)));
 lista:=coalesce(enc.state->'encontros'->posicao->'recompensas','[]'::jsonb)||jsonb_build_array(premio);
 update public.campaign_encounters set state=jsonb_set(enc.state,array['encontros',posicao::text,'recompensas'],lista,true),version=enc.version+1 where campaign_id=p_campaign;
 perform public.codex_npc_inventory_done(p_note,p_operation);
 return public.codex_npc_inventory_result(p_note)||jsonb_build_object('encounterVersion',enc.version+1);
end $$;
revoke all on function public.codex_npc_loot_collect(uuid,uuid,text,text,int,uuid,text,bigint,text) from public,anon;
grant execute on function public.codex_npc_loot_collect(uuid,uuid,text,text,int,uuid,text,bigint,text) to authenticated;

-- Troca ou remoção da ficha de um NPC sem perder o inventário: os itens e moedas ficam num lugar só, na mesma transação da troca.
-- Sai uma ficha de personagem: o que ela tinha passa ao inventário do NPC. Entra uma ficha de personagem: ela recebe o que havia.
create function public.codex_npc_sheet_replace(p_campaign uuid,p_entry uuid,p_version int,p_nova jsonb,p_operation uuid,p_revision int default null,p_confirm text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.codex_npc_inventory; s public.character_sheets; tipo text:=p_nova->>'tipo'; nova jsonb:=p_nova; resultado jsonb; itens jsonb; moedas jsonb; destino jsonb; carteira jsonb;
begin
 r:=public.codex_npc_inventory_row(p_campaign,p_entry);
 -- repetição: o inventário já foi movido na primeira vez; a função da 0022 reconhece a mesma operação
 if p_operation::text=any(r.operations) then return public.codex_npc_sheet_set(p_campaign,p_entry,p_version,p_nova,p_operation,p_revision,p_confirm); end if;
 select * into s from public.character_sheets x where x.character_id=p_entry and x.campaign_id=p_campaign for update;
 if s.character_id is not null then
  itens:=private_ficha.lista(s.draft->'inventory');
  moedas:=public.codex_npc_coins(s.draft->'currency','{}'::jsonb);
 end if;
 if tipo='personagem' then
  if s.character_id is null then itens:=r.items; moedas:=r.coins; end if;
  destino:=public.codex_npc_merge_items(private_ficha.lista(nova#>'{draft,inventory}'),
     coalesce((select jsonb_agg((e-'description')||jsonb_build_object('equipped',coalesce((e->>'equipped')::boolean,false),'origin',coalesce(e->>'origin','acquired')) order by n) from jsonb_array_elements(itens) with ordinality t(e,n)),'[]'::jsonb));
  carteira:=public.codex_npc_coins(nova#>'{draft,currency}',coalesce(moedas,'{}'::jsonb));
  if nova#>'{draft}' is not null then
   nova:=jsonb_set(jsonb_set(nova,'{draft,inventory}',destino),'{draft,currency}',carteira);
  end if;
 end if;
 resultado:=public.codex_npc_sheet_set(p_campaign,p_entry,p_version,nova,p_operation,p_revision,p_confirm);
 if tipo='personagem' then
  if s.character_id is null then update public.codex_npc_inventory set items='[]'::jsonb,coins='{}'::jsonb where note_id=p_entry; end if;
 elsif s.character_id is not null then
  update public.codex_npc_inventory set items=public.codex_npc_merge_items(r.items,itens),coins=public.codex_npc_coins(r.coins,moedas) where note_id=p_entry;
 end if;
 perform public.codex_npc_inventory_done(p_entry,p_operation);
 return resultado;
end $$;
revoke all on function public.codex_npc_sheet_replace(uuid,uuid,int,jsonb,uuid,int,text) from public,anon;
grant execute on function public.codex_npc_sheet_replace(uuid,uuid,int,jsonb,uuid,int,text) to authenticated;

commit;

-- Reversão: supabase/rollback/0025_inventario_npc_down.sql
