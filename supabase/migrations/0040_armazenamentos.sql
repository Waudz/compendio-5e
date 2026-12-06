-- 0040: armazenamentos (comércios e recipientes). PROPOSTA, NÃO APLICADA. Requer a 0033 (e a 0025 para o encontro). Aditiva: três funções novas; nada existente é alterado.
--  * codex_storage_link: troca o NPC responsável e o local de um armazenamento já criado (a codex_storage_save só os define na criação).
--  * codex_storage_loot_collect: retira do armazenamento e acrescenta a recompensa ao encontro numa única transação (como a coleta de NPC da 0025).
--    O conteúdo do recipiente nunca é copiado: sai dele no ato da coleta, e uma operação repetida (resposta perdida) não retira de novo.
--  * codex_storage_capability: o front só oferece essas opções quando ela existe.
begin;

create function public.codex_storage_capability() returns boolean language sql stable security invoker set search_path='' as $$ select true $$;
revoke all on function public.codex_storage_capability() from public,anon;
grant execute on function public.codex_storage_capability() to authenticated;

create function public.codex_storage_link(p_campaign uuid,p_storage uuid,p_note uuid,p_location uuid) returns void
language plpgsql security definer set search_path='' as $$
declare id_ uuid;
begin
 perform private_ficha.mestre(p_campaign);
 if p_note is not null and not exists(select 1 from public.campaign_codex c where c.id=p_note and c.campaign_id=p_campaign and c.category='npc' and c.deleted_at is null) then raise exception 'npc_indisponivel' using errcode='P0002'; end if;
 if p_location is not null and not exists(select 1 from public.campaign_codex c where c.id=p_location and c.campaign_id=p_campaign and c.category='location' and c.deleted_at is null) then raise exception 'local_indisponivel' using errcode='P0002'; end if;
 update public.codex_storages set note_id=p_note,location_id=p_location,version=version+1,updated_at=now() where id=p_storage and campaign_id=p_campaign returning id into id_;
 if id_ is null then raise exception 'deposito_indisponivel' using errcode='P0002'; end if;
end $$;
revoke all on function public.codex_storage_link(uuid,uuid,uuid,uuid) from public,anon;
grant execute on function public.codex_storage_link(uuid,uuid,uuid,uuid) to authenticated;

create function public.codex_storage_loot_collect(p_campaign uuid,p_storage uuid,p_item text,p_coin text,p_quantity int,p_operation uuid,p_encounter text,p_encounter_version bigint,p_name text) returns jsonb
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
 nome:=left(btrim(coalesce(nullif(item->>'customName',''),nullif(btrim(coalesce(p_name,'')),''),item->>'itemId',p_coin)),80);
 premio:=jsonb_strip_nulls(jsonb_build_object('id',p_operation::text,'nome',nome,'quantidade',p_quantity,'itemId',item->>'itemId','moeda',p_coin,'descricao',left('Coletado de '||r.name,300)));
 lista:=coalesce(enc.state->'encontros'->posicao->'recompensas','[]'::jsonb)||jsonb_build_array(premio);
 update public.campaign_encounters set state=jsonb_set(enc.state,array['encontros',posicao::text,'recompensas'],lista,true),version=enc.version+1 where campaign_id=p_campaign;
 return jsonb_build_object('items',itens,'coins',moedas,'version',r.version+1,'encounterVersion',enc.version+1);
end $$;
revoke all on function public.codex_storage_loot_collect(uuid,uuid,text,text,int,uuid,text,bigint,text) from public,anon;
grant execute on function public.codex_storage_loot_collect(uuid,uuid,text,text,int,uuid,text,bigint,text) to authenticated;

commit;

-- Reversão: supabase/rollback/0040_armazenamentos_down.sql
