-- 0027: Descobertas (autoria, objeto específico, imagens da campanha) e itens mágicos (conhecimento, identificação, sintonização).
-- PROPOSTA, NÃO APLICADA. Depende da 0026. Aplicar só com autorização expressa do responsável.
-- Compatível com o aplicativo publicado: só acrescenta tabelas, colunas e funções e substitui funções mantendo as assinaturas.
-- Nenhum registro, ficha ou inventário é regravado. Os únicos ajustes de dados são: (a) preencher a lista de itens conhecidos com o que
-- os jogadores já tiveram ou já viam, e (b) retirar as duas poções mágicas da lista de itens que o jogador pode acrescentar sozinho.
-- Substitui também codex_asset_access (capa própria) e codex_npc_loot_collect (leva a Descoberta ao loot).
-- Substitui codex_save, codex_reveal, codex_project, codex_holders, codex_definitions_for, codex_grant_item e
-- codex_npc_inventory_check: conferir antes com supabase/preflight/0027_conferir.sql.
begin;

create function public.codex_items_capability() returns boolean language sql stable security invoker set search_path='' as $$ select true $$;
revoke all on function public.codex_items_capability() from public,anon;
grant execute on function public.codex_items_capability() to authenticated;

-- objeto específico de uma Descoberta (marca que viaja com a instância no inventário) e capa escolhida
alter table public.campaign_codex add column object_instance text check (object_instance is null or object_instance ~ '^[0-9a-f-]{36}$');
alter table public.campaign_codex add column cover_type text check (cover_type is null or cover_type in ('Carta','Mapa','Livro','Diário encontrado','Documento','Item mágico','Artefato','Objeto relevante','Pista','Rumor','Segredo','nenhuma'));
-- capa enviada para um mapa (a imagem enviada em image_path é o mapa em si) e capa herdada de um item do catálogo
alter table public.campaign_codex add column cover_path text check (cover_path is null or cover_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}$');
alter table public.campaign_codex add column cover_item text check (cover_item is null or (length(cover_item)<=200 and cover_item ~ '^[a-z0-9]+([.-][a-z0-9]+)*$'));
create unique index campaign_codex_objeto on public.campaign_codex(campaign_id,object_instance) where object_instance is not null and deleted_at is null;

-- Campos de autoria em texto livre (quando há um registro escolhido, vale o vínculo).
create or replace function public.codex_save(p_campaign uuid,p_entry uuid,p_version int,p_data jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare c public.campaign_codex; nid uuid; cat text; note_kind text; path text; meta_new jsonb; reg boolean;
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 if jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>140000 or octet_length((p_data-'sheet')::text)>48000 then raise exception 'dados_invalidos'; end if;
 if p_version is null or p_version<0 or (p_entry is not null and p_version=0) then raise exception 'versao_invalida'; end if;
 if p_data ? 'fields' and (jsonb_typeof(p_data->'fields')<>'object' or exists(select 1 from jsonb_each(p_data->'fields') f where f.key not in ('nickname','race','age','occupation','birthplace','residence','type','region','map','inhabitants','memberCount','history','context','personality','relationships','objectives','origin','purpose','provisional','classLevel','leadership','headquarters','classification','appearance','habitat','behavior','diet','capabilities','weaknesses','defenses','strategies','sightings','rumor','knownName','author','recipient','creator') or jsonb_typeof(f.value)<>'string' or length(f.value #>> '{}')>4000)) then raise exception 'campos_invalidos'; end if;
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

create or replace function public.codex_reveal(p_campaign uuid,p_entry uuid,p_version int,p_visible boolean,p_revealed text[],p_links jsonb default '{}'::jsonb,p_sheet jsonb default null) returns void
language plpgsql security definer set search_path='' as $$
declare c public.campaign_codex;
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 select * into c from public.campaign_codex where id=p_entry and campaign_id=p_campaign and deleted_at is null for update;
 if c.id is null or c.version is distinct from p_version then raise exception 'conflito_de_versao'; end if;
 if p_visible is null or p_revealed is null or cardinality(p_revealed)>120 or exists(select 1 from unnest(p_revealed) k where k is null or not (k in ('name','description','image','holders','sheet','vitalStatus','nickname','race','age','occupation','birthplace','residence','type','region','map','inhabitants','memberCount','history','context','personality','relationships','objectives','origin','purpose','provisional','classLevel','leadership','headquarters','classification','appearance','habitat','behavior','diet','capabilities','weaknesses','defenses','strategies','rumor','knownName','author','recipient','creator','sightings') or k ~ '^sheet:[a-z0-9-]{1,40}$')) then raise exception 'chaves_invalidas'; end if;
 if p_links is null or jsonb_typeof(p_links)<>'object' or exists(select 1 from jsonb_each(p_links) x where jsonb_typeof(x.value)<>'boolean' or not exists(select 1 from public.codex_links l where l.campaign_id=p_campaign and l.id::text=x.key and p_entry in (l.source_id,l.target_id))) then raise exception 'vinculo_invalido'; end if;
 if p_sheet is not null then
  perform public.codex_check_sheet(p_sheet);
  update public.notes set meta=jsonb_set(meta,'{sheet}',p_sheet) where id=p_entry and meta->'sheet' is distinct from p_sheet;
 end if;
 update public.codex_links l set revealed=(x.value)::boolean from jsonb_each_text(p_links) x where l.campaign_id=p_campaign and l.id::text=x.key;
 update public.campaign_codex set visible=p_visible,revealed=array(select distinct k from unnest(p_revealed) k where c.category<>'monster' or not (k='sheet' or k like 'sheet:%') order by k),registered=registered or p_visible,version=version+1 where id=p_entry;
 perform public.codex_announce(p_entry);
end $$;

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
   'secret',n.meta->>'secret','knowledgeLevel',c.knowledge_level,'objectDefinitionId',c.object_definition_id,'objectInstance',c.object_instance,'coverType',c.cover_type,'coverPath',c.cover_path,'coverItem',c.cover_item,'combatDefinitionId',c.combat_definition_id,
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
  'coverType',case when 'image'=any(c.revealed) or 'type'=any(c.revealed) then c.cover_type end,
  'coverPath',case when 'image'=any(c.revealed) then c.cover_path end,
  'coverItem',case when 'image'=any(c.revealed) and 'name'=any(c.revealed) then c.cover_item end,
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

create or replace function public.codex_npc_inventory_check(p_items jsonb,p_coins jsonb) returns void language plpgsql immutable set search_path='' as $$
begin
 if p_items is null or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)>500 or octet_length(p_items::text)>200000
   or exists(select 1 from jsonb_array_elements(p_items) i where jsonb_typeof(i)<>'object'
      or exists(select 1 from jsonb_object_keys(i) k where k not in ('id','itemId','quantity','equipped','origin','customName','description','objectId','baseItemId'))
      or coalesce(length(i->>'id'),0) not between 1 and 80 or coalesce(i->>'itemId','') !~ '^[a-z0-9]+([.-][a-z0-9]+)*$' or length(i->>'itemId')>200
      or jsonb_typeof(i->'quantity') is distinct from 'number' or (i->>'quantity') !~ '^[0-9]{1,7}$' or (i->>'quantity')::int not between 1 and 1000000
      or length(coalesce(i->>'customName',''))>120 or length(coalesce(i->>'description',''))>500)
   or (select count(distinct i->>'id') from jsonb_array_elements(p_items) i)<>jsonb_array_length(p_items)
   then raise exception 'inventario_invalido'; end if;
 if p_coins is null or jsonb_typeof(p_coins)<>'object' or exists(select 1 from jsonb_each(p_coins) c where c.key not in ('cp','sp','ep','gp','pp')
     or jsonb_typeof(c.value)<>'number' or (c.value#>>'{}') !~ '^[0-9]{1,9}$') then raise exception 'moedas_invalidas'; end if;
end $$;

-- ---------------------------------------------------------------- imagens padrão por campanha
create table public.campaign_discovery_images (
 campaign_id uuid not null references public.campaigns(id) on delete cascade,
 tipo text not null check (tipo in ('Carta','Mapa','Livro','Diário encontrado','Documento','Item mágico','Artefato','Objeto relevante','Pista','Rumor','Segredo')),
 image text not null check (image = 'nenhuma' or (length(image) <= 400000 and image ~ '^data:image/(webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$')),   -- 'nenhuma' = desativada
 updated_at timestamptz not null default now(),
 primary key (campaign_id,tipo)
);
alter table public.campaign_discovery_images enable row level security;
revoke all on public.campaign_discovery_images from public,anon,authenticated;

create function public.codex_discovery_images(p_campaign uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_member(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 return coalesce((select jsonb_object_agg(tipo,image) from public.campaign_discovery_images where campaign_id=p_campaign),'{}'::jsonb);
end $$;
revoke all on function public.codex_discovery_images(uuid) from public,anon;
grant execute on function public.codex_discovery_images(uuid) to authenticated;

-- Sem linha: imagem original. 'nenhuma': desativada. p_image nulo restaura o original; p_tipo nulo vale para todos os tipos.
create function public.codex_discovery_image_set(p_campaign uuid,p_tipo text,p_image text) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 if p_image is null then delete from public.campaign_discovery_images where campaign_id=p_campaign and (p_tipo is null or tipo=p_tipo); return; end if;
 if p_tipo is null then
  if p_image<>'nenhuma' then raise exception 'dados_invalidos'; end if;
  insert into public.campaign_discovery_images(campaign_id,tipo,image) select p_campaign,t,'nenhuma' from unnest(array['Carta','Mapa','Livro','Diário encontrado','Documento','Item mágico','Artefato','Objeto relevante','Pista','Rumor','Segredo']) t
   on conflict (campaign_id,tipo) do update set image='nenhuma',updated_at=now();
  return;
 end if;
 insert into public.campaign_discovery_images(campaign_id,tipo,image) values(p_campaign,p_tipo,p_image)
  on conflict (campaign_id,tipo) do update set image=excluded.image,updated_at=now();
end $$;
revoke all on function public.codex_discovery_image_set(uuid,text,text) from public,anon;
grant execute on function public.codex_discovery_image_set(uuid,text,text) to authenticated;

-- ---------------------------------------------------------------- autoria e destinatário: um vínculo por papel, com inversa automática
create function public.codex_discovery_person(p_campaign uuid,p_entry uuid,p_kind text,p_target uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 if p_kind is null or p_kind not in ('author','recipient','creator') or not exists(select 1 from public.campaign_codex c where c.id=p_entry and c.campaign_id=p_campaign and c.category='discovery' and c.deleted_at is null)
  then raise exception 'vinculo_invalido'; end if;
 delete from public.codex_links where campaign_id=p_campaign and source_id=p_entry and kind=p_kind and target_id is distinct from p_target;
 if p_target is not null and not exists(select 1 from public.codex_links where campaign_id=p_campaign and source_id=p_entry and kind=p_kind and target_id=p_target) then
  perform public.codex_link(p_campaign,p_entry,p_target,p_kind,
   case p_kind when 'author' then 'Escrito por' when 'recipient' then 'Endereçado a' else 'Criado por' end,
   case p_kind when 'author' then 'Escreveu' when 'recipient' then 'Destinatário de' else 'Criou' end,false);
 end if;
end $$;
revoke all on function public.codex_discovery_person(uuid,uuid,text,uuid) from public,anon;
grant execute on function public.codex_discovery_person(uuid,uuid,text,uuid) to authenticated;

-- ---------------------------------------------------------------- objeto específico
/* Onde está o objeto: fichas e inventários de NPC. Objetos criados pela 0026 (definição exclusiva custom-desc-) valem pela definição. */
create function private_ficha.objeto_confere(i jsonb,p_instance text,p_definition text,p_campaign uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce(i->>'objectId'=p_instance,false) or (coalesce(p_definition like 'custom-desc-%',false) and (i->>'itemId'=p_definition
   or exists(select 1 from private_ficha.mascaras m where m.campaign_id=p_campaign and m.token=i->>'itemId' and m.definition_id=p_definition)))
$$;
revoke all on function private_ficha.objeto_confere(jsonb,text,text,uuid) from public,anon,authenticated;

create function private_ficha.objeto_onde(p_campaign uuid,p_instance text,p_definition text) returns table(holder uuid,npc boolean,item jsonb)
language sql stable security definer set search_path='' as $$
 select s.character_id,false,i from public.character_sheets s, jsonb_array_elements(private_ficha.lista(s.draft->'inventory')) i
  where s.campaign_id=p_campaign and private_ficha.objeto_confere(i,p_instance,p_definition,p_campaign)
 union all
 select v.note_id,true,i from public.codex_npc_inventory v, jsonb_array_elements(v.items) i
  where v.campaign_id=p_campaign and private_ficha.objeto_confere(i,p_instance,p_definition,p_campaign)
$$;
revoke all on function private_ficha.objeto_onde(uuid,text,text) from public,anon,authenticated;

-- Exemplar retirado de um inventário e ainda sem dono (coletado como loot): guardado inteiro para não ser recriado.
create table private_ficha.objetos_soltos (
 campaign_id uuid not null references public.campaigns(id) on delete cascade,
 object_instance text not null,
 item jsonb not null,
 primary key (campaign_id,object_instance)
);
revoke all on private_ficha.objetos_soltos from public,anon,authenticated;

/* Só itens mágicos e artefatos têm identificação. Um documento ou objeto comum é entregue como o que é fisicamente ("Carta"); o título e o
   conteúdo continuam controlados pelo conhecimento da Descoberta. */
create function private_ficha.descoberta_magica(p_entry uuid) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(n.meta#>>'{codex,type}' in ('Item mágico','Artefato'),false) from public.notes n where n.id=p_entry
$$;
revoke all on function private_ficha.descoberta_magica(uuid) from public,anon,authenticated;
-- um objeto comum criado antes com o título da Descoberta passa a ter o nome genérico, para a posse não revelar nada
create function private_ficha.nome_generico(p_campaign uuid,p_entry uuid,p_title text) returns void language plpgsql security definer set search_path='' as $$
declare c public.campaign_codex; tipo text; generico text;
begin
 select * into c from public.campaign_codex where id=p_entry;
 if c.object_definition_id not like 'custom-desc-%' or private_ficha.descoberta_magica(p_entry) then return; end if;
 select n.meta#>>'{codex,type}' into tipo from public.notes n where n.id=p_entry;
 generico:=case tipo when 'Diário encontrado' then 'Diário' when 'Objeto relevante' then 'Objeto' else coalesce(tipo,'Objeto') end;
 -- os dois nomes da definição chegam a quem tem o objeto: nenhum pode levar o título
 update public.campaign_definitions set data=jsonb_set(jsonb_set(data,'{definition,nome}',to_jsonb(case when data#>>'{definition,nome}'=p_title then generico else data#>>'{definition,nome}' end)),
   '{definition,en}',to_jsonb(case when data#>>'{definition,en}'=p_title then generico else coalesce(data#>>'{definition,en}',generico) end)),version=version+1,updated_at=now()
  where campaign_id=p_campaign and kind='item' and definition_id=c.object_definition_id and p_title in (data#>>'{definition,nome}',data#>>'{definition,en}');
end $$;
revoke all on function private_ficha.nome_generico(uuid,uuid,text) from public,anon,authenticated;

create function private_ficha.mascarar(p_campaign uuid,p_definition text,p_mask jsonb) returns text
language plpgsql security definer set search_path='' as $$
declare token text:='unid-'||replace(gen_random_uuid()::text,'-',''); b jsonb:=p_mask->'base';
begin
 if jsonb_typeof(p_mask)<>'object' then raise exception 'operacao_invalida' using errcode='23514'; end if;
 -- a aparência mundana (ataque, dano, CA) nunca leva nome, raridade nem propriedades mágicas
 if b is not null and jsonb_typeof(b)<>'null' and (jsonb_typeof(b)<>'object' or octet_length(b::text)>4000
    or exists(select 1 from jsonb_object_keys(b) k where k not in ('categoria','arma','armadura'))
    or coalesce(b->>'categoria','') not in ('arma','armadura','escudo','equipamento')) then raise exception 'operacao_invalida' using errcode='23514'; end if;
 insert into private_ficha.mascaras(token,campaign_id,definition_id,nome,descricao,peso,base)
  values(token,p_campaign,p_definition,btrim(p_mask->>'nome'),coalesce(p_mask->>'descricao',''),case when jsonb_typeof(p_mask->'peso')='number' then (p_mask->>'peso')::numeric end,
   case when jsonb_typeof(b)='object' then b end);
 return token;
end $$;
alter table private_ficha.mascaras add column base jsonb;
revoke all on function private_ficha.mascarar(uuid,text,jsonb) from public,anon,authenticated;

-- Entrega do mestre. Sem identificação, cada unidade é uma instância própria: identificar uma não identifica as outras.
create or replace function public.codex_grant_item(p_campaign uuid,p_character uuid,p_definition_id text,p_quantity integer,p_mask jsonb,p_operation uuid) returns void
language plpgsql security definer set search_path='' as $$
declare s public.character_sheets; d jsonb; item_id text; unidade jsonb; novos jsonb:='[]'::jsonb; base_id text;
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 if p_operation is null or p_quantity is null or p_quantity not between 1 and 1000 or (p_mask is not null and p_quantity>20)
   or coalesce(p_definition_id,'') !~ '^[a-z0-9]+([.-][a-z0-9]+)*$' or length(p_definition_id)>200 or p_definition_id like 'unid-%' then
  raise exception 'operacao_invalida' using errcode='23514'; end if;
 if p_definition_id like 'custom-%' and not exists(select 1 from public.campaign_definitions x where x.campaign_id=p_campaign and x.kind='item' and x.definition_id=p_definition_id) then
  raise exception 'definicao_inexistente' using errcode='P0002'; end if;
 select * into s from public.character_sheets c where c.character_id=p_character and c.campaign_id=p_campaign for update;
 if not found then raise exception 'destino_invalido' using errcode='P0002'; end if;
 if p_operation::text=any(s.operacoes) then return; end if;
 base_id:=nullif(p_mask->>'baseItemId','');
 if base_id is not null and (base_id !~ '^[a-z0-9]+([.-][a-z0-9]+)*$' or length(base_id)>200) then raise exception 'operacao_invalida' using errcode='23514'; end if;
 for n in 1..case when p_mask is null then 1 else p_quantity end loop
  item_id:=case when p_mask is null then p_definition_id else private_ficha.mascarar(p_campaign,p_definition_id,p_mask-'baseItemId') end;
  unidade:=jsonb_strip_nulls(jsonb_build_object('id',gen_random_uuid()::text,'itemId',item_id,'quantity',case when p_mask is null then p_quantity else 1 end,'equipped',false,'origin','acquired','baseItemId',base_id));
  novos:=novos||jsonb_build_array(unidade);
 end loop;
 d:=jsonb_set(s.draft,'{inventory}',private_ficha.lista(s.draft->'inventory')||novos);
 d:=private_ficha.com_movimento(d,'Recebeu '||p_quantity||'× {item} do mestre',item_id);
 perform private_ficha.gravar(p_character,d,p_operation,'transferencia');
end $$;

-- Leva o objeto de uma Descoberta até um personagem ou NPC, esteja onde estiver (entrega, transferência e saque). Tudo ou nada.
create function public.codex_object_give(p_campaign uuid,p_entry uuid,p_target uuid,p_mask jsonb,p_operation uuid) returns void
language plpgsql security definer set search_path='' as $$
declare c public.campaign_codex; s public.character_sheets; o public.character_sheets; v public.codex_npc_inventory; atual record; item jsonb; ficha boolean;
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 if p_operation is null or p_target is null then raise exception 'operacao_invalida' using errcode='23514'; end if;
 select * into c from public.campaign_codex where id=p_entry and campaign_id=p_campaign and category='discovery' and deleted_at is null for update;
 if c.id is null or c.object_definition_id is null then raise exception 'objeto_inexistente' using errcode='P0002'; end if;
 if not private_ficha.descoberta_magica(c.id) then p_mask:=null; end if;
 perform private_ficha.nome_generico(p_campaign,c.id,(select title from public.notes where id=c.id));
 if c.object_instance is null then
  c.object_instance:=gen_random_uuid()::text;
  update public.campaign_codex set object_instance=c.object_instance where id=c.id;
 end if;
 select * into s from public.character_sheets x where x.character_id=p_target and x.campaign_id=p_campaign for update;
 ficha:=found;
 if ficha and p_operation::text=any(s.operacoes) then return; end if;
 if not ficha then v:=public.codex_npc_inventory_row(p_campaign,p_target); if p_operation::text=any(v.operations) then return; end if; end if;
 for atual in select * from private_ficha.objeto_onde(p_campaign,c.object_instance,c.object_definition_id) loop
  item:=coalesce(item,atual.item);
  if atual.holder=p_target then return; end if;
  if atual.npc then
   update public.codex_npc_inventory set items=coalesce((select jsonb_agg(e order by n) from jsonb_array_elements(items) with ordinality t(e,n) where e->>'id'<>atual.item->>'id'),'[]'::jsonb),version=version+1,updated_at=now() where note_id=atual.holder;
  else
   select * into o from public.character_sheets x where x.character_id=atual.holder for update;
   perform private_ficha.gravar(atual.holder,private_ficha.com_movimento(private_ficha.trocar_item(o.draft,atual.item->>'id',null),'O mestre moveu {item}',atual.item->>'itemId'),gen_random_uuid(),'transferencia');
  end if;
 end loop;
 if item is null then
  select sl.item into item from private_ficha.objetos_soltos sl where sl.campaign_id=p_campaign and sl.object_instance=c.object_instance;
 end if;
 delete from private_ficha.objetos_soltos sl where sl.campaign_id=p_campaign and sl.object_instance=c.object_instance;
 if item is null then
  item:=jsonb_build_object('itemId',case when p_mask is null then c.object_definition_id else private_ficha.mascarar(p_campaign,c.object_definition_id,p_mask-'baseItemId') end);
 end if;
 item:=(item-'attuned')||jsonb_build_object('id',gen_random_uuid()::text,'quantity',1,'equipped',false,'origin','acquired','objectId',c.object_instance);
 if ficha then
  select * into s from public.character_sheets x where x.character_id=p_target;
  perform private_ficha.gravar(p_target,private_ficha.com_movimento(jsonb_set(s.draft,'{inventory}',private_ficha.lista(s.draft->'inventory')||jsonb_build_array(item)),'Recebeu 1× {item} do mestre',item->>'itemId'),p_operation,'transferencia');
 else
  update public.codex_npc_inventory set items=items||jsonb_build_array(item) where note_id=p_target;
  perform public.codex_npc_inventory_done(p_target,p_operation);
 end if;
end $$;
revoke all on function public.codex_object_give(uuid,uuid,uuid,jsonb,uuid) from public,anon;
grant execute on function public.codex_object_give(uuid,uuid,uuid,jsonb,uuid) to authenticated;

-- "Registrar como descoberta" pelo inventário: marca a instância que já existe, sem criar cópia. Numa pilha, separa uma unidade.
create function public.codex_object_attach(p_campaign uuid,p_entry uuid,p_holder uuid,p_instance text) returns void
language plpgsql security definer set search_path='' as $$
declare c public.campaign_codex; s public.character_sheets; v public.codex_npc_inventory; item jsonb; lista jsonb; marca text; def text; qtd int; ficha boolean;
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 select * into c from public.campaign_codex where id=p_entry and campaign_id=p_campaign and category='discovery' and deleted_at is null for update;
 if c.id is null then raise exception 'objeto_inexistente' using errcode='P0002'; end if;
 if c.object_definition_id is not null then raise exception 'objeto_ja_associado'; end if;
 select * into s from public.character_sheets x where x.character_id=p_holder and x.campaign_id=p_campaign for update;
 ficha:=found;
 if ficha then lista:=private_ficha.lista(s.draft->'inventory'); else v:=public.codex_npc_inventory_row(p_campaign,p_holder); lista:=v.items; end if;
 select e into item from jsonb_array_elements(lista) e where e->>'id'=p_instance;
 if item is null then raise exception 'item_inexistente' using errcode='P0002'; end if;
 if item->>'objectId' is not null and exists(select 1 from public.campaign_codex x where x.campaign_id=p_campaign and x.object_instance=item->>'objectId' and x.deleted_at is null) then raise exception 'objeto_ja_registrado'; end if;
 select m.definition_id into def from private_ficha.mascaras m where m.campaign_id=p_campaign and m.token=item->>'itemId';
 def:=coalesce(def,item->>'itemId');
 marca:=coalesce(item->>'objectId',gen_random_uuid()::text);
 qtd:=(item->>'quantity')::int;
 if qtd>1 then
  lista:=(select jsonb_agg(case when e->>'id'=p_instance then e||jsonb_build_object('quantity',qtd-1) else e end order by n) from jsonb_array_elements(lista) with ordinality t(e,n))
   ||jsonb_build_array((item-'attuned')||jsonb_build_object('id',gen_random_uuid()::text,'quantity',1,'equipped',false,'objectId',marca));
 else
  lista:=(select jsonb_agg(case when e->>'id'=p_instance then e||jsonb_build_object('objectId',marca) else e end order by n) from jsonb_array_elements(lista) with ordinality t(e,n));
 end if;
 if ficha then
  perform set_config('compendio.sintonia','on',true);   -- preserva a sintonização da instância apenas marcada
  perform private_ficha.gravar(p_holder,jsonb_set(s.draft,'{inventory}',lista),gen_random_uuid(),'transferencia');
  perform set_config('compendio.sintonia','',true);
 else
  update public.codex_npc_inventory set items=lista,version=version+1,updated_at=now() where note_id=p_holder;
 end if;
 update public.campaign_codex set object_definition_id=def,object_instance=marca,version=version+1 where id=c.id;
end $$;
revoke all on function public.codex_object_attach(uuid,uuid,uuid,text) from public,anon;
grant execute on function public.codex_object_attach(uuid,uuid,uuid,text) to authenticated;

-- Registro, autoria, capa, objeto e entrega numa única transação: ou tudo é salvo, ou nada.
create function public.codex_discovery_save(p_campaign uuid,p_entry uuid,p_version int,p_data jsonb,p_extra jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare nid uuid; c public.campaign_codex; obj jsonb; papel record; antes text;
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 if p_extra is null or jsonb_typeof(p_extra)<>'object' or p_data->>'category' is distinct from 'discovery' then raise exception 'dados_invalidos'; end if;
 if p_entry is not null then select title into antes from public.notes where id=p_entry and campaign_id=p_campaign; end if;
 nid:=public.codex_save(p_campaign,p_entry,p_version,p_data);
 if p_extra ? 'coverType' then update public.campaign_codex set cover_type=p_extra->>'coverType' where id=nid; end if;
 if p_extra ? 'coverItem' then update public.campaign_codex set cover_item=p_extra->>'coverItem' where id=nid; end if;
 if p_extra ? 'coverPath' then
  if p_extra->>'coverPath' is not null and (split_part(p_extra->>'coverPath','/',1)<>p_campaign::text or split_part(p_extra->>'coverPath','/',2)<>nid::text) then raise exception 'imagem_de_outro_registro'; end if;
  update public.campaign_codex set cover_path=p_extra->>'coverPath' where id=nid;
 end if;
 for papel in select * from jsonb_each_text(coalesce(p_extra->'people','{}'::jsonb)) loop
  perform public.codex_discovery_person(p_campaign,nid,papel.key,papel.value::uuid);
 end loop;
 select * into c from public.campaign_codex where id=nid;
 obj:=p_extra->'object';
 if jsonb_typeof(obj)='object' and c.object_definition_id is null then
  if coalesce(obj->>'definitionId','') !~ '^custom-[a-z0-9-]+$' or length(obj->>'definitionId')>200 then raise exception 'dados_invalidos'; end if;
  perform public.codex_definition_save(p_campaign,'item',obj->>'definitionId',0,obj->>'baseId',jsonb_build_object('definition',obj->'definition'),coalesce(obj->'sheet','[]'::jsonb));
  update public.campaign_codex set object_definition_id=obj->>'definitionId',object_instance=gen_random_uuid()::text where id=nid;
  perform private_ficha.nome_generico(p_campaign,nid,btrim(p_data->>'title'));
 elsif antes is not null and c.object_definition_id like 'custom-desc-%' and not private_ficha.descoberta_magica(nid) then
  perform private_ficha.nome_generico(p_campaign,nid,antes);
 elsif antes is not null and c.object_definition_id like 'custom-desc-%' and antes is distinct from btrim(p_data->>'title') then
  -- o objeto mágico criado para a Descoberta acompanha o nome dela
  update public.campaign_definitions set data=jsonb_set(data,'{definition,nome}',to_jsonb(btrim(p_data->>'title'))),version=version+1,updated_at=now()
   where campaign_id=p_campaign and kind='item' and definition_id=c.object_definition_id and data#>>'{definition,nome}'=antes;
 end if;
 if jsonb_typeof(p_extra->'attach')='object' then
  perform public.codex_object_attach(p_campaign,nid,(p_extra#>>'{attach,holder}')::uuid,p_extra#>>'{attach,instance}');
 end if;
 if jsonb_typeof(p_extra->'give')='object' then
  perform public.codex_object_give(p_campaign,nid,(p_extra#>>'{give,character}')::uuid,case when jsonb_typeof(p_extra#>'{give,mask}')='object' then p_extra#>'{give,mask}' end,(p_extra#>>'{give,operation}')::uuid);
 end if;
 return nid;
end $$;
revoke all on function public.codex_discovery_save(uuid,uuid,int,jsonb,jsonb) from public,anon;
grant execute on function public.codex_discovery_save(uuid,uuid,int,jsonb,jsonb) to authenticated;

-- Nome e descrição aparentes podem ser ajustados depois da entrega, sem tocar na identidade verdadeira.
create function public.codex_mask_update(p_campaign uuid,p_token text,p_nome text,p_descricao text) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 update private_ficha.mascaras set nome=btrim(p_nome),descricao=coalesce(p_descricao,'') where token=p_token and campaign_id=p_campaign and identified_at is null;
 if not found then raise exception 'item_inexistente' using errcode='P0002'; end if;
end $$;
revoke all on function public.codex_mask_update(uuid,text,text,text) from public,anon;
grant execute on function public.codex_mask_update(uuid,text,text,text) to authenticated;

-- Posse derivada dos inventários reais (fichas e NPCs). O jogador só a recebe com `holders` revelado e só vê quem ele pode conhecer.
create or replace function public.codex_holders(p_campaign uuid, p_entry uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare ref text; marca text; mestre boolean;
begin
 if not public.is_member(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 mestre:=public.is_master(p_campaign);
 select case when category='item' then definition_id else object_definition_id end,case when category='discovery' then object_instance end into ref,marca
  from public.campaign_codex where id=p_entry and campaign_id=p_campaign and category in ('item','discovery') and deleted_at is null
  and public.codex_visible(id) and (mestre or 'holders'=any(revealed));
 if ref is null then return '[]'::jsonb; end if;
 return coalesce((select jsonb_agg(distinct jsonb_build_object('id',n.id,'title',n.title))
 from public.character_sheets f join public.notes n on n.id=f.character_id
 where f.campaign_id=p_campaign and n.campaign_id=p_campaign and n.kind='character' and n.visibility='campaign' and n.deleted_at is null
 and coalesce(private.situacao_personagem(n.id), 'ativo') not in ('aguardando', 'arquivado')
 and exists(select 1 from jsonb_array_elements(private_ficha.lista(f.draft->'inventory')) i
  where (case when marca is not null then private_ficha.objeto_confere(i,marca,ref,p_campaign)
      else i->>'itemId'=ref or exists(select 1 from private_ficha.mascaras m where m.campaign_id=p_campaign and m.token=i->>'itemId' and m.definition_id=ref) end)
   and case when jsonb_typeof(i->'quantity')='number' then (i->>'quantity')::numeric>0 else false end)), '[]'::jsonb)
 || case when marca is null then '[]'::jsonb else coalesce((select jsonb_agg(distinct jsonb_build_object('id',e.id,'title',case when mestre then n.title else public.codex_public_title(e.id) end))
   from private_ficha.objeto_onde(p_campaign,marca,ref) h
   join public.campaign_codex e on e.id=h.holder and e.campaign_id=p_campaign and e.category='npc' and e.deleted_at is null
   join public.notes n on n.id=e.id
   where mestre or public.codex_node_open(p_campaign,e.id,true)),'[]'::jsonb) end;
end $$;

-- Ligação entre o item do inventário e a Descoberta, só do que quem pergunta pode conhecer (capa e "abrir o documento").
create function public.codex_objects_for(p_campaign uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare mestre boolean;
begin
 if auth.uid() is null or not public.is_member(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 mestre:=public.is_master(p_campaign);
 return coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('objectId',c.object_instance,'definitionId',case when c.object_definition_id like 'custom-desc-%' or mestre then c.object_definition_id end,
   'entryId',c.id,'title',case when mestre then n.title else public.codex_public_title(c.id) end,
   'type',case when mestre or 'type'=any(c.revealed) then n.meta#>>'{codex,type}' end,
   'coverType',case when mestre or 'image'=any(c.revealed) or 'type'=any(c.revealed) then c.cover_type end,
   'imagePath',case when mestre or 'image'=any(c.revealed) then c.image_path end,
   'coverPath',case when mestre or 'image'=any(c.revealed) then c.cover_path end,
   'coverItem',case when mestre or ('image'=any(c.revealed) and 'name'=any(c.revealed)) then c.cover_item end,
   'framing',case when mestre or 'image'=any(c.revealed) then n.meta->'framing' end)))
  from public.campaign_codex c join public.notes n on n.id=c.id
  where c.campaign_id=p_campaign and c.category='discovery' and c.deleted_at is null and n.deleted_at is null and c.object_definition_id is not null
   and (mestre or public.codex_node_open(p_campaign,c.id,true))),'[]'::jsonb);
end $$;
revoke all on function public.codex_objects_for(uuid) from public,anon;
grant execute on function public.codex_objects_for(uuid) to authenticated;

-- ---------------------------------------------------------------- conhecimento do catálogo de itens (dois estados)
create table public.campaign_known_items (
 campaign_id uuid not null references public.campaigns(id) on delete cascade,
 definition_id text not null check (definition_id ~ '^[a-z0-9]+([.-][a-z0-9]+)*$' and length(definition_id)<=200 and definition_id not like 'unid-%'),
 known_at timestamptz not null default now(),
 primary key (campaign_id,definition_id)
);
alter table public.campaign_known_items enable row level security;
revoke all on public.campaign_known_items from public,anon,authenticated;

create function public.codex_known_items(p_campaign uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_member(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(definition_id order by definition_id) from public.campaign_known_items where campaign_id=p_campaign),'[]'::jsonb);
end $$;
revoke all on function public.codex_known_items(uuid) from public,anon;
grant execute on function public.codex_known_items(uuid) to authenticated;

create function public.codex_item_knowledge_set(p_campaign uuid,p_definition_id text,p_known boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 if p_known is null then raise exception 'dados_invalidos'; end if;
 if p_known then insert into public.campaign_known_items(campaign_id,definition_id) values(p_campaign,p_definition_id) on conflict do nothing;
 else delete from public.campaign_known_items where campaign_id=p_campaign and definition_id=p_definition_id; end if;
end $$;
revoke all on function public.codex_item_knowledge_set(uuid,text,boolean) from public,anon;
grant execute on function public.codex_item_knowledge_set(uuid,text,boolean) to authenticated;

-- o que um jogador tem identificado passa a ser conhecido pela campanha e continua conhecido mesmo depois de perdido
create function private_ficha.conhecer_item() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.item_id !~ '^[a-z0-9]+([.-][a-z0-9]+)*$' or new.item_id like 'unid-%' or new.item_id like 'custom-desc-%' then return null; end if;
 insert into public.campaign_known_items(campaign_id,definition_id)
  select s.campaign_id,new.item_id from public.character_sheets s where s.character_id=new.character_id and s.owner_id is distinct from private_ficha.mestre_de(s.campaign_id)
  on conflict do nothing;
 return null;
end $$;
revoke all on function private_ficha.conhecer_item() from public,anon,authenticated;
create trigger itens_vistos_conhecer after insert on private_ficha.itens_vistos for each row execute function private_ficha.conhecer_item();

insert into public.campaign_known_items(campaign_id,definition_id)
 select distinct s.campaign_id,v.item_id from private_ficha.itens_vistos v join public.character_sheets s on s.character_id=v.character_id
  where s.owner_id is distinct from private_ficha.mestre_de(s.campaign_id) and v.item_id ~ '^[a-z0-9]+([.-][a-z0-9]+)*$' and v.item_id not like 'unid-%' and v.item_id not like 'custom-desc-%'
 on conflict do nothing;
insert into public.campaign_known_items(campaign_id,definition_id)
 select distinct c.campaign_id,c.definition_id from public.campaign_codex c
  where c.category='item' and c.visible and c.deleted_at is null and c.definition_id is not null and c.definition_id not like 'custom-desc-%' and 'name'=any(c.revealed)
 on conflict do nothing;

create or replace function public.codex_definitions_for(p_campaign uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare master boolean;
begin
 if auth.uid() is null or not public.is_member(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 master:=public.is_master(p_campaign);
 return coalesce((
  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('kind',d.kind,'definitionId',d.definition_id,
    'baseId',case when master then d.base_id end,'version',d.version,
    'data',jsonb_build_object('definition',d.data->'definition','descricao',d.data->'descricao'))) order by d.updated_at,d.definition_id)
  from public.campaign_definitions d where d.campaign_id=p_campaign and (master
   -- definições de criaturas são exclusivas do mestre, mesmo com a página totalmente revelada
   or (d.kind='item' and exists(select 1 from public.campaign_known_items k where k.campaign_id=p_campaign and k.definition_id=d.definition_id))
   or (d.kind='item' and exists(select 1 from public.campaign_codex c join public.notes n on n.id=c.id
        where c.campaign_id=p_campaign and c.category=d.kind and c.system_id='dnd5e-2014' and c.definition_id=d.definition_id
         and c.visible and c.deleted_at is null and n.deleted_at is null and public.codex_identified(c.revealed,n.meta->'sheet')))
   or (d.kind='item' and exists(select 1 from private_ficha.itens_vistos v join public.character_sheets s on s.character_id=v.character_id
        where s.campaign_id=p_campaign and s.owner_id=auth.uid() and v.item_id=d.definition_id)))
 ),'[]'::jsonb) || coalesce((
  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('kind','item','definitionId',m.token,'version',1,'mask',true,
    'identifiesAs',case when master then m.definition_id end,
    'document',case when m.definition_id ~ '^custom-desc-(carta|mapa|livro|diario-encontrado|documento|objeto-relevante)-' then true end,
    'data',jsonb_build_object('definition',jsonb_strip_nulls(jsonb_build_object('id',m.token,'en','Unidentified','nome',m.nome,'categoria',coalesce(m.base->>'categoria','equipamento'),'raridade','mundano','peso',m.peso,'arma',m.base->'arma','armadura',m.base->'armadura')),
      'descricao',nullif(m.descricao,'')))) order by m.created_at,m.token)
  from private_ficha.mascaras m where m.campaign_id=p_campaign and m.identified_at is null and (master
   or exists(select 1 from private_ficha.itens_vistos v join public.character_sheets s on s.character_id=v.character_id
        where s.campaign_id=p_campaign and s.owner_id=auth.uid() and v.item_id=m.token))
 ),'[]'::jsonb);
end $$;

-- poções mágicas deixam a lista do que o jogador acrescenta sozinho; as que já estão nos inventários continuam lá
delete from private_ficha.itens_livres where item_id in ('potion-of-climbing','potion-of-healing-common');

-- ---------------------------------------------------------------- identificação e sintonização da instância
-- Sintonizar só pela função própria; a marca do objeto não é criada, copiada nem apagada pelo jogador.
create function private_ficha.guarda_marcas() returns trigger language plpgsql security definer set search_path='' as $$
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
 return new;
end $$;
revoke all on function private_ficha.guarda_marcas() from public,anon,authenticated;
create trigger character_sheets_marcas before insert or update of draft on public.character_sheets for each row execute function private_ficha.guarda_marcas();

-- A sintonização é de um personagem: ao ir para um inventário de NPC (ficha removida ou trocada), a marca não acompanha o objeto.
create function private_ficha.npc_sem_sintonia() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from jsonb_array_elements(new.items) i where i ? 'attuned') then
  new.items:=(select coalesce(jsonb_agg(i-'attuned' order by o),'[]'::jsonb) from jsonb_array_elements(new.items) with ordinality t(i,o));
 end if;
 return new;
end $$;
revoke all on function private_ficha.npc_sem_sintonia() from public,anon,authenticated;
create trigger codex_npc_inventory_sintonia before insert or update of items on public.codex_npc_inventory for each row execute function private_ficha.npc_sem_sintonia();

-- O jogador confirma que cumpriu o requisito (Identificação ou descanso curto estudando): só aquela instância é identificada.
create function public.codex_identify_instance(p_character_id uuid,p_instancia text,p_operacao uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.character_sheets; m private_ficha.mascaras; d jsonb; item jsonb;
begin
 if p_operacao is null or p_instancia is null then raise exception 'operacao_invalida' using errcode='23514'; end if;
 s:=private_ficha.travar(p_character_id);
 if p_operacao::text=any(s.operacoes) then return private_ficha.resultado_item(s); end if;
 item:=private_ficha.item_de(s.draft,p_instancia);
 if item is null then raise exception 'item_inexistente' using errcode='P0002'; end if;
 select * into m from private_ficha.mascaras x where x.token=item->>'itemId' and x.campaign_id=s.campaign_id for update;
 if not found then raise exception 'item_ja_identificado'; end if;
 d:=private_ficha.trocar_item(s.draft,p_instancia,item||jsonb_build_object('itemId',m.definition_id));
 if not exists(select 1 from jsonb_array_elements(private_ficha.lista(d->'inventory')) e where e->>'itemId'=m.token) and jsonb_typeof(d#>'{play,historico}')='array' then
  d:=jsonb_set(d,'{play,historico}',coalesce((select jsonb_agg(case when h->>'itemId'=m.token then h||jsonb_build_object('itemId',m.definition_id) else h end order by n) from jsonb_array_elements(d#>'{play,historico}') with ordinality t(h,n)),'[]'::jsonb));
 end if;
 d:=private_ficha.com_movimento(d,'Identificou {item}',m.definition_id);
 -- a identificação não sintoniza: a marca anterior, se houvesse, é preservada pela guarda
 s:=private_ficha.gravar(p_character_id,d,p_operacao,'transferencia');
 if m.definition_id not like 'custom-desc-%' and (auth.uid() is distinct from private_ficha.mestre_de(s.campaign_id) or s.owner_id is distinct from private_ficha.mestre_de(s.campaign_id)) then
  insert into public.campaign_known_items(campaign_id,definition_id) values(s.campaign_id,m.definition_id) on conflict do nothing;
 end if;
 if not exists(select 1 from public.character_sheets x, jsonb_array_elements(private_ficha.lista(x.draft->'inventory')) e where x.campaign_id=s.campaign_id and e->>'itemId'=m.token)
   and not exists(select 1 from public.codex_npc_inventory v, jsonb_array_elements(v.items) e where v.campaign_id=s.campaign_id and e->>'itemId'=m.token) then
  update private_ficha.mascaras set identified_at=now() where token=m.token;
 end if;
 return private_ficha.resultado_item(s);
end $$;
revoke all on function public.codex_identify_instance(uuid,text,uuid) from public,anon;
grant execute on function public.codex_identify_instance(uuid,text,uuid) to authenticated;

-- Itens do catálogo SRD que exigem sintonização (mesma lista do aplicativo; um teste falha se divergirem).
create table private_ficha.itens_sintonia (item_id text primary key);
revoke all on private_ficha.itens_sintonia from public,anon,authenticated;
insert into private_ficha.itens_sintonia(item_id) values
  ('amulet-of-health'), ('amulet-of-proof-against-detection-and-location'), ('amulet-of-the-planes'), ('animated-shield'), ('armor-of-invulnerability'),
  ('armor-of-resistance'), ('armor-of-vulnerability'), ('arrow-catching-shield'), ('belt-of-dwarvenkind'), ('belt-of-giant-strength-cloud'),
  ('belt-of-giant-strength-fire'), ('belt-of-giant-strength-frost'), ('belt-of-giant-strength-hill'), ('belt-of-giant-strength-stone'), ('belt-of-giant-strength-storm'),
  ('berserker-axe'), ('boots-of-levitation'), ('boots-of-speed'), ('boots-of-striding-and-springing'), ('boots-of-the-winterlands'),
  ('bracers-of-archery'), ('bracers-of-defense'), ('brooch-of-shielding'), ('candle-of-invocation'), ('cloak-of-arachnida'),
  ('cloak-of-displacement'), ('cloak-of-elvenkind'), ('cloak-of-protection'), ('cloak-of-the-bat'), ('crystal-ball-of-mind-reading'),
  ('crystal-ball-of-telepathy'), ('crystal-ball-of-true-seeing'), ('cube-of-force'), ('dancing-sword'), ('defender'),
  ('demon-armor'), ('dragon-scale-mail-black'), ('dragon-scale-mail-blue'), ('dragon-scale-mail-brass'), ('dragon-scale-mail-bronze'),
  ('dragon-scale-mail-copper'), ('dragon-scale-mail-gold'), ('dragon-scale-mail-green'), ('dragon-scale-mail-red'), ('dragon-scale-mail-silver'),
  ('dragon-scale-mail-white'), ('dwarven-thrower'), ('eyes-of-charming'), ('eyes-of-the-eagle'), ('flame-tongue'),
  ('frost-brand'), ('gauntlets-of-ogre-power'), ('gem-of-seeing'), ('gloves-of-missile-snaring'), ('gloves-of-swimming-and-climbing'),
  ('hat-of-disguise'), ('headband-of-intellect'), ('helm-of-brilliance'), ('helm-of-telepathy'), ('helm-of-teleportation'),
  ('holy-avenger'), ('ioun-stone-of-absorption'), ('ioun-stone-of-agility'), ('ioun-stone-of-awareness'), ('ioun-stone-of-fortitude'),
  ('ioun-stone-of-greater-absorption'), ('ioun-stone-of-insight'), ('ioun-stone-of-intellect'), ('ioun-stone-of-leadership'), ('ioun-stone-of-mastery'),
  ('ioun-stone-of-protection'), ('ioun-stone-of-regeneration'), ('ioun-stone-of-reserve'), ('ioun-stone-of-strength'), ('ioun-stone-of-sustenance'),
  ('luck-blade'), ('mace-of-disruption'), ('mace-of-terror'), ('mantle-of-spell-resistance'), ('medallion-of-thoughts'),
  ('necklace-of-adaptation'), ('necklace-of-prayer-beads'), ('nine-lives-stealer'), ('oathbow'), ('orb-of-dragonkind'),
  ('pearl-of-power'), ('periapt-of-wound-closure'), ('pipes-of-the-sewers'), ('plate-armor-of-etherealness'), ('ring-of-djinni-summoning'),
  ('ring-of-elemental-command-air'), ('ring-of-elemental-command-earth'), ('ring-of-elemental-command-fire'), ('ring-of-elemental-command-water'), ('ring-of-evasion'),
  ('ring-of-feather-falling'), ('ring-of-free-action'), ('ring-of-invisibility'), ('ring-of-jumping'), ('ring-of-mind-shielding'),
  ('ring-of-protection'), ('ring-of-regeneration'), ('ring-of-resistance-acid'), ('ring-of-resistance-cold'), ('ring-of-resistance-fire'),
  ('ring-of-resistance-force'), ('ring-of-resistance-lightning'), ('ring-of-resistance-necrotic'), ('ring-of-resistance-poison'), ('ring-of-resistance-psychic'),
  ('ring-of-resistance-radiant'), ('ring-of-resistance-thunder'), ('ring-of-shooting-stars'), ('ring-of-spell-storing'), ('ring-of-spell-turning'),
  ('ring-of-telekinesis'), ('ring-of-the-ram'), ('ring-of-warmth'), ('ring-of-x-ray-vision'), ('robe-of-eyes'),
  ('robe-of-scintillating-colors'), ('robe-of-stars'), ('robe-of-the-archmagi'), ('rod-of-absorption'), ('rod-of-alertness'),
  ('rod-of-lordly-might'), ('rod-of-rulership'), ('scarab-of-protection'), ('scimitar-of-speed'), ('shield-of-missile-attraction'),
  ('slippers-of-spider-climbing'), ('spellguard-shield'), ('staff-of-charming'), ('staff-of-fire'), ('staff-of-frost'),
  ('staff-of-healing'), ('staff-of-power'), ('staff-of-striking'), ('staff-of-swarming-insects'), ('staff-of-the-magi'),
  ('staff-of-the-python'), ('staff-of-the-woodlands'), ('staff-of-thunder-and-lightning'), ('staff-of-withering'), ('stone-of-good-luck-luckstone'),
  ('sun-blade'), ('sword-of-life-stealing'), ('sword-of-sharpness'), ('sword-of-wounding'), ('talisman-of-pure-good'),
  ('talisman-of-the-sphere'), ('talisman-of-ultimate-evil'), ('trident-of-fish-command'), ('vorpal-sword'), ('wand-of-binding'),
  ('wand-of-enemy-detection'), ('wand-of-fear'), ('wand-of-fireballs'), ('wand-of-lightning-bolts'), ('wand-of-paralysis'),
  ('wand-of-polymorph'), ('wand-of-the-war-mage-1'), ('wand-of-the-war-mage-2'), ('wand-of-the-war-mage-3'), ('wand-of-web'),
  ('wand-of-wonder'), ('winged-boots'), ('wings-of-flying');

-- Sintonização (2014): relação entre o personagem e a instância; no máximo três, sem duas cópias do mesmo item.
-- A definição da campanha (substituição ou criação) manda sobre o catálogo. Requisitos de classe etc. são confirmados na mesa.
create function public.codex_attune(p_character_id uuid,p_instancia text,p_ativa boolean,p_operacao uuid) returns jsonb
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
  if not coalesce((select x.data#>>'{definition,sintonia}'='true' from public.campaign_definitions x where x.campaign_id=s.campaign_id and x.kind='item' and x.definition_id=item->>'itemId'),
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
revoke all on function public.codex_attune(uuid,text,boolean,uuid) from public,anon;
grant execute on function public.codex_attune(uuid,text,boolean,uuid) to authenticated;

-- ---------------------------------------------------------------- capa própria no armazenamento privado
create or replace function public.codex_asset_access(p_name text,p_write boolean) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare cid uuid; eid uuid;
begin
 if p_name !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
 cid:=split_part(p_name,'/',1)::uuid; eid:=split_part(p_name,'/',2)::uuid;
 return exists(select 1 from public.campaign_codex c where c.id=eid and c.campaign_id=cid and c.deleted_at is null
 and (public.is_master(cid) or (not p_write and (c.image_path=p_name or c.cover_path=p_name) and 'image'=any(c.revealed) and public.codex_visible(eid))));
end $$;

-- ---------------------------------------------------------------- loot
-- A coleta do inventário do NPC leva a identificação da Descoberta para a recompensa e conserva o exemplar.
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
 if item is not null then
  insert into private_ficha.objetos_soltos(campaign_id,object_instance,item) values(p_campaign,coalesce(item->>'objectId','premio:'||p_operation::text),item)
   on conflict (campaign_id,object_instance) do update set item=excluded.item;
 end if;
 nome:=left(btrim(coalesce(nullif(item->>'customName',''),nullif(btrim(coalesce(p_name,'')),''),item->>'itemId',p_coin)),80);
 -- a descrição acompanha o item até o jogador: só o nome autorizado
 select coalesce(public.codex_public_title(p_note),'um NPC') into npc;
 premio:=jsonb_strip_nulls(jsonb_build_object('id',p_operation::text,'nome',nome,'quantidade',p_quantity,'itemId',item->>'itemId',
   'moeda',case when p_coin in ('cp','sp','gp') then p_coin end,
   'descobertaId',(select x.id::text from public.campaign_codex x where x.campaign_id=p_campaign and x.object_instance=item->>'objectId' and x.deleted_at is null),'descricao',left('Coletado de '||npc,300)));
 lista:=coalesce(enc.state->'encontros'->posicao->'recompensas','[]'::jsonb)||jsonb_build_array(premio);
 update public.campaign_encounters set state=jsonb_set(enc.state,array['encontros',posicao::text,'recompensas'],lista,true),version=enc.version+1 where campaign_id=p_campaign;
 perform public.codex_npc_inventory_done(p_note,p_operation);
 return public.codex_npc_inventory_result(p_note)||jsonb_build_object('encounterVersion',enc.version+1);
end $$;

-- Distribuição do loot de um encontro (usada por Encontros e pela Iniciativa): Descobertas, itens e moedas. Numa só transação o
-- destinatário recebe no próprio inventário e a linha fica coletada e distribuída. Repetir a mesma operação não entrega de novo.
-- `entregue` conta o que foi mesmo para um inventário: o registro manual não pode desfazê-lo.
create function public.codex_loot_deliver(p_campaign uuid,p_encounter text,p_line text,p_target uuid,p_quantity int,p_mask jsonb,p_operation uuid,p_encounter_version bigint) returns jsonb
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
  base_item:=jsonb_strip_nulls(jsonb_build_object('equipped',false,'origin','acquired','baseItemId',saido->>'baseItemId',
    'customName',coalesce(saido->>'customName',case when saido is null and linha->>'itemId' is null then left(linha->>'nome',120) end)));
  if p_mask is not null and item_id not like 'unid-%' and item_id<>'item-personalizado' then
   if p_quantity>20 then raise exception 'operacao_invalida' using errcode='23514'; end if;
   for unidades in 1..p_quantity loop
    novos:=novos||jsonb_build_array(base_item||jsonb_build_object('id',gen_random_uuid()::text,'itemId',private_ficha.mascarar(p_campaign,item_id,p_mask-'baseItemId'),'quantity',1));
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
revoke all on function public.codex_loot_deliver(uuid,text,text,uuid,int,jsonb,uuid,bigint) from public,anon;
grant execute on function public.codex_loot_deliver(uuid,text,text,uuid,int,jsonb,uuid,bigint) to authenticated;

commit;

-- Reversão: supabase/rollback/0027_descobertas_itens_down.sql
