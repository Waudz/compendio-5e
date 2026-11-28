-- Reversão da 0026. Recusa quando há dados que só existem com ela: nada é apagado em silêncio.
begin;
do $$ begin
 if exists(select 1 from public.codex_diary_links) or exists(select 1 from public.campaign_codex where object_definition_id is not null)
    or exists(select 1 from public.notes n where jsonb_typeof(n.meta->'codex')='object' and ((n.meta->'codex') ? 'rumor' or (n.meta->'codex') ? 'knownName'))
    or exists(select 1 from public.campaign_codex where 'rumor'=any(revealed) or 'knownName'=any(revealed)) then
  raise exception 'reversao_0026_recusada: ha rumores, nomes conhecidos, vinculos com o Diario ou objetos de descoberta; exporte ou limpe antes';
 end if;
end $$;
drop function public.codex_diary_links_for(uuid);
drop function public.codex_diary_link(uuid,uuid,uuid,boolean);
drop table public.codex_diary_links;
drop function public.codex_discovery_object(uuid,uuid,int,text);
drop function public.codex_knowledge_set(uuid,uuid,int,text,text[],jsonb,jsonb);
drop function public.codex_compendium_capability();
create or replace function public.codex_save(p_campaign uuid,p_entry uuid,p_version int,p_data jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare c public.campaign_codex; nid uuid; cat text; note_kind text; path text; meta_new jsonb; reg boolean;
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 if jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>140000 or octet_length((p_data-'sheet')::text)>48000 then raise exception 'dados_invalidos'; end if;
 if p_version is null or p_version<0 or (p_entry is not null and p_version=0) then raise exception 'versao_invalida'; end if;
 if p_data ? 'fields' and (jsonb_typeof(p_data->'fields')<>'object' or exists(select 1 from jsonb_each(p_data->'fields') f where f.key not in ('nickname','race','age','occupation','birthplace','residence','type','region','map','inhabitants','memberCount','history','context','personality','relationships','objectives','origin','purpose','provisional','classLevel','leadership','headquarters','classification','appearance','habitat','behavior','diet','capabilities','weaknesses','defenses','strategies','sightings') or jsonb_typeof(f.value)<>'string' or length(f.value #>> '{}')>4000)) then raise exception 'campos_invalidos'; end if;
 if p_data ? 'framing' and (jsonb_typeof(p_data->'framing')<>'object' or exists(select 1 from jsonb_each(p_data->'framing') f where f.key not in ('zoom','x','y') or jsonb_typeof(f.value)<>'number') or not coalesce((p_data#>>'{framing,zoom}')::numeric between 1 and 3 and (p_data#>>'{framing,x}')::numeric between 0 and 100 and (p_data#>>'{framing,y}')::numeric between 0 and 100,false)) then raise exception 'enquadramento_invalido'; end if;
 if p_data ? 'sheet' then perform public.codex_check_sheet(p_data->'sheet'); end if;
 cat:=p_data->>'category'; reg:=coalesce((p_data->>'registered')::boolean,true);
 if cat not in ('npc','location','organization','discovery','monster','item') or cat is null then raise exception 'categoria_invalida'; end if;
 if jsonb_typeof(coalesce(p_data->'description','[]'::jsonb))<>'array' then raise exception 'descricao_invalida'; end if;
 note_kind:=case cat when 'npc' then 'npc' when 'location' then 'location' when 'organization' then 'faction' else 'page' end;
 if p_entry is not null then
  select * into c from public.campaign_codex where id=p_entry and campaign_id=p_campaign and deleted_at is null for update;
  if c.id is null or c.version<>p_version then raise exception 'conflito_de_versao'; end if;
  if c.instance_id is distinct from nullif(p_data->>'instanceId','') or c.category<>cat or c.definition_id is distinct from nullif(p_data->>'definitionId','') or c.system_id<>coalesce(p_data->>'systemId','dnd5e-2014') then raise exception 'referencia_imutavel'; end if;
  nid:=c.id;
 else
  if p_version<>0 then raise exception 'versao_invalida'; end if;
  nid:=gen_random_uuid();
 end if;
 path:=nullif(p_data->>'imagePath','');
 if path is not null and (split_part(path,'/',1)<>p_campaign::text or split_part(path,'/',2)<>nid::text) then raise exception 'imagem_de_outro_registro'; end if;
 if p_entry is null then
  insert into public.notes(id,campaign_id,owner_id,kind,title,content,visibility,meta)
  values(nid,p_campaign,auth.uid(),note_kind,btrim(p_data->>'title'),coalesce(p_data->'description','[]'::jsonb),'private',jsonb_build_object('secret',p_data->>'secret','sheet',coalesce(p_data->'sheet','[]'::jsonb),'codex',coalesce(p_data->'fields','{}'::jsonb),'framing',coalesce(p_data->'framing','{"zoom":1,"x":50,"y":50}'::jsonb)));
  insert into public.campaign_codex(id,campaign_id,category,system_id,definition_id,instance_id,image_path,registered)
  values(nid,p_campaign,cat,coalesce(p_data->>'systemId','dnd5e-2014'),nullif(p_data->>'definitionId',''),nullif(p_data->>'instanceId',''),path,reg);
 else
  select meta into meta_new from public.notes where id=nid;
  update public.notes set title=btrim(p_data->>'title'),content=coalesce(p_data->'description','[]'::jsonb),meta=jsonb_build_object('secret',p_data->>'secret','sheet',coalesce(p_data->'sheet',meta_new->'sheet','[]'::jsonb),'codex',coalesce(p_data->'fields',meta_new->'codex','{}'::jsonb),'framing',coalesce(p_data->'framing',meta_new->'framing','{"zoom":1,"x":50,"y":50}'::jsonb)) where id=nid;
  update public.campaign_codex set image_path=path,registered=registered or reg where id=nid;
  perform public.codex_announce(nid);
 end if;
 return nid;
end $$;

create or replace function public.codex_public_title(p_entry uuid) returns text language sql stable security definer set search_path='' as $$
 select case when 'name'=any(c.revealed) then n.title
  when 'nickname'=any(c.revealed) and nullif(btrim(n.meta#>>'{codex,nickname}'),'') is not null then btrim(n.meta#>>'{codex,nickname}')
  else public.codex_neutral_title(c.category) end
 from public.campaign_codex c join public.notes n on n.id=c.id where c.id=p_entry
$$;

create or replace function public.codex_project(p_entry uuid,p_player boolean) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare c public.campaign_codex; n public.notes; full_id boolean; sheet jsonb; monster boolean;
begin
 select * into c from public.campaign_codex where id=p_entry;
 select * into n from public.notes where id=p_entry;
 sheet:=case when jsonb_typeof(n.meta->'sheet')='array' then n.meta->'sheet' else '[]'::jsonb end;
 if not p_player then
  return jsonb_strip_nulls(jsonb_build_object('id',c.id,'category',c.category,'systemId',c.system_id,'version',c.version,
   'title',n.title,'description',n.content,'fields',n.meta->'codex','sheet',sheet,'framing',n.meta->'framing',
   'imagePath',c.image_path,'imageDefinitionId',c.definition_id,'definitionId',c.definition_id,'instanceId',c.instance_id,
   'secret',n.meta->>'secret','combatDefinitionId',c.combat_definition_id,
   'characterSheet',case when exists(select 1 from public.character_sheets s where s.character_id=c.id) then true end,'vitalStatus',coalesce((select v.estado from public.character_life v where v.note_id=c.id),'vivo'),'visible',c.visible,'revealed',to_jsonb(c.revealed),'registered',c.registered));
 end if;
 -- criatura: o jogador nunca recebe seção técnica nem a identificação da definição, em nenhum nível de conhecimento
 monster:=c.category='monster';
 if monster then sheet:='[]'::jsonb; end if;
 full_id:=not monster and c.definition_id is not null and public.codex_identified(c.revealed,sheet);
 -- sem número de versão: ele contaria edições secretas
 return jsonb_strip_nulls(jsonb_build_object('id',c.id,
  'category',case when c.category='item' and not full_id then 'discovery' else c.category end,
  'systemId',c.system_id,'visible',true,
  'vitalStatus',case when 'vitalStatus'=any(c.revealed) and c.category='npc' then coalesce((select v.estado from public.character_life v where v.note_id=c.id),'vivo') end,
  'title',public.codex_public_title(c.id),
  'description',case when 'description'=any(c.revealed) then public.codex_refs_json(c.campaign_id,n.content) end,
  'fields',(select jsonb_object_agg(f.key,public.codex_refs_json(c.campaign_id,f.value)) from jsonb_each(case when jsonb_typeof(n.meta->'codex')='object' then n.meta->'codex' else '{}'::jsonb end) f where f.key=any(c.revealed)),
  'sheet',(select jsonb_agg(s.value order by s.ordinality) from jsonb_array_elements(sheet) with ordinality s where 'sheet'=any(c.revealed) or ('sheet:'||(s.value->>'k'))=any(c.revealed)),
  'framing',case when 'image'=any(c.revealed) then n.meta->'framing' end,
  'imagePath',case when 'image'=any(c.revealed) then c.image_path end,
  'imageDefinitionId',case when 'image'=any(c.revealed) and 'name'=any(c.revealed) then c.definition_id end,
  'definitionId',case when full_id then c.definition_id end,
  'relatedTerms',(select jsonb_agg(x->>'title') from jsonb_array_elements(public.codex_links_projection(c.campaign_id,c.id,true)) x)));
end $$;

create or replace function public.codex_reveal(p_campaign uuid,p_entry uuid,p_version int,p_visible boolean,p_revealed text[],p_links jsonb default '{}'::jsonb,p_sheet jsonb default null) returns void
language plpgsql security definer set search_path='' as $$
declare c public.campaign_codex;
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 select * into c from public.campaign_codex where id=p_entry and campaign_id=p_campaign and deleted_at is null for update;
 if c.id is null or c.version is distinct from p_version then raise exception 'conflito_de_versao'; end if;
 if p_visible is null or p_revealed is null or cardinality(p_revealed)>120 or exists(select 1 from unnest(p_revealed) k where k is null or not (k in ('name','description','image','holders','sheet','vitalStatus','nickname','race','age','occupation','birthplace','residence','type','region','map','inhabitants','memberCount','history','context','personality','relationships','objectives','origin','purpose','provisional','classLevel','leadership','headquarters','classification','appearance','habitat','behavior','diet','capabilities','weaknesses','defenses','strategies','sightings') or k ~ '^sheet:[a-z0-9-]{1,40}$')) then raise exception 'chaves_invalidas'; end if;
 if p_links is null or jsonb_typeof(p_links)<>'object' or exists(select 1 from jsonb_each(p_links) x where jsonb_typeof(x.value)<>'boolean' or not exists(select 1 from public.codex_links l where l.campaign_id=p_campaign and l.id::text=x.key and p_entry in (l.source_id,l.target_id))) then raise exception 'vinculo_invalido'; end if;
 if p_sheet is not null then
  perform public.codex_check_sheet(p_sheet);
  update public.notes set meta=jsonb_set(meta,'{sheet}',p_sheet) where id=p_entry and meta->'sheet' is distinct from p_sheet;
 end if;
 update public.codex_links l set revealed=(x.value)::boolean from jsonb_each_text(p_links) x where l.campaign_id=p_campaign and l.id::text=x.key;
 update public.campaign_codex set visible=p_visible,revealed=array(select distinct k from unnest(p_revealed) k where c.category<>'monster' or not (k='sheet' or k like 'sheet:%') order by k),registered=registered or p_visible,version=version+1 where id=p_entry;
 perform public.codex_announce(p_entry);
end $$;

create or replace function public.codex_holders(p_campaign uuid, p_entry uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare ref text;
begin
 if not public.is_member(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 select definition_id into ref from public.campaign_codex where id=p_entry and campaign_id=p_campaign and category='item' and deleted_at is null
  and public.codex_visible(id) and (public.is_master(p_campaign) or 'holders'=any(revealed));
 if ref is null then return '[]'::jsonb; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',n.id,'title',n.title))
 from public.character_sheets f join public.notes n on n.id=f.character_id
 where f.campaign_id=p_campaign and n.campaign_id=p_campaign and n.kind='character' and n.visibility='campaign' and n.deleted_at is null
 and coalesce(private.situacao_personagem(n.id), 'ativo') not in ('aguardando', 'arquivado')
 and exists(select 1 from jsonb_array_elements(private_ficha.lista(f.draft->'inventory')) i
  where (i->>'itemId'=ref or exists(select 1 from private_ficha.mascaras m where m.campaign_id=p_campaign and m.token=i->>'itemId' and m.definition_id=ref))
   and case when jsonb_typeof(i->'quantity')='number' then (i->>'quantity')::numeric>0 else false end)), '[]'::jsonb);
end $$;

create or replace function public.codex_npc_loot_collect(p_campaign uuid,p_note uuid,p_item text,p_coin text,p_quantity int,p_operation uuid,p_encounter text,p_encounter_version bigint,p_name text) returns jsonb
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
alter table public.campaign_codex drop column object_definition_id;
alter table public.campaign_codex drop column knowledge_level;
commit;
