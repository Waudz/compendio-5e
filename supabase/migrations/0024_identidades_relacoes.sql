-- 0024: cargos nos vínculos, hierarquia de locais sem ciclos e naturalidade/residência do próprio personagem.
-- PROPOSTA, NÃO APLICADA. Depende da 0023 (já aplicada: não reaplicar). Aplicar só com autorização expressa do responsável.
-- Aditiva: não apaga dados e não altera políticas RLS. Os vínculos continuam sendo a única fonte de cada relação.
begin;

alter table public.codex_links add column role text check (role is null or length(btrim(role)) between 1 and 80);
-- verdadeiro: vínculo criado pelo dono do personagem na própria identidade (só estes ele pode trocar)
alter table public.codex_links add column by_owner boolean not null default false;

create function public.codex_identity_capability() returns boolean language sql stable security invoker set search_path='' as $$ select true $$;
revoke all on function public.codex_identity_capability() from public,anon;
grant execute on function public.codex_identity_capability() to authenticated;

-- O cargo acompanha a visibilidade do próprio vínculo.
create or replace function public.codex_links_projection(p_campaign uuid,p_entry uuid,p_player boolean) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(item order by item->>'relation', item->>'title'),'[]'::jsonb) from (
  select jsonb_strip_nulls(jsonb_build_object('id',l.id,'targetId',n.id,'kind',l.kind,
   'title',case when p_player and c.id is not null then public.codex_public_title(n.id) else n.title end,
   'category',case when c.id is null then 'character'
     when p_player and c.category='item' and not public.codex_identified(c.revealed,n.meta->'sheet') then 'discovery' else c.category end,
   'relation',case when l.source_id=p_entry then l.relation else l.inverse end,
   'outgoing',l.source_id=p_entry,
   'role',l.role,
   'revealed',case when not p_player then l.revealed end)) item
  from public.codex_links l join public.notes n on n.id=case when l.source_id=p_entry then l.target_id else l.source_id end
  left join public.campaign_codex c on c.id=n.id
  where l.campaign_id=p_campaign and (l.source_id=p_entry or l.target_id=p_entry) and (not p_player or l.revealed)
   and public.codex_node_open(p_campaign,n.id,p_player)) s
$$;

create function public.codex_link_role(p_campaign uuid,p_link uuid,p_role text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 if length(btrim(coalesce(p_role,'')))>80 then raise exception 'cargo_invalido'; end if;
 update public.codex_links set role=nullif(btrim(coalesce(p_role,'')),'') where id=p_link and campaign_id=p_campaign;
 if not found then raise exception 'vinculo_invalido'; end if;
end $$;
revoke all on function public.codex_link_role(uuid,uuid,text) from public,anon;
grant execute on function public.codex_link_role(uuid,uuid,text) to authenticated;

-- Escala geográfica do tipo de local; nulo = sem tipo ou "Outro" (não restringe).
create function public.codex_location_rank(p_type text) returns int language sql immutable set search_path='' as $$
 select case
  when p_type='Plano' then 0 when p_type='Mundo' then 1 when p_type='Continente' then 2
  when p_type in ('Região','Reino','Ilha') then 3
  when p_type in ('Floresta','Montanha','Rio','Lago','Deserto','Caverna') then 4
  when p_type in ('Cidade','Vila','Aldeia','Povoado') then 5
  when p_type in ('Bairro','Distrito') then 6 when p_type in ('Rua','Praça') then 7
  when p_type in ('Taverna','Bar','Hospedaria','Loja','Oficina','Castelo','Fortaleza','Torre','Templo','Residência','Ruína','Masmorra','Acampamento','Esconderijo') then 8
 end
$$;
revoke all on function public.codex_location_rank(text) from public,anon,authenticated;

-- "Localizado em" entre locais: um local superior, sem ciclos e sem escala invertida (uma taverna não contém uma vila).
-- Locais naturais e construções cabem em qualquer lugar. Só vale para vínculos novos: os existentes não são tocados.
create function public.codex_location_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare filho int; pai int; eh boolean;
begin
 if new.kind<>'located' then return new; end if;
 select count(*)=2 into eh from public.campaign_codex c where c.id in (new.source_id,new.target_id) and c.category='location';
 if not eh then return new; end if;
 perform pg_advisory_xact_lock(hashtextextended('codex-locais:'||new.campaign_id::text,0));
 if exists(select 1 from public.codex_links l join public.campaign_codex c on c.id=l.target_id and c.category='location' and c.deleted_at is null
   where l.campaign_id=new.campaign_id and l.kind='located' and l.source_id=new.source_id) then raise exception 'local_ja_tem_superior'; end if;
 if exists(with recursive acima(id) as (
     select new.target_id
     union select l.target_id from public.codex_links l join acima a on l.source_id=a.id where l.campaign_id=new.campaign_id and l.kind='located')
   select 1 from acima where id=new.source_id) then raise exception 'hierarquia_circular'; end if;
 select public.codex_location_rank(n.meta#>>'{codex,type}') into filho from public.notes n where n.id=new.source_id;
 select public.codex_location_rank(n.meta#>>'{codex,type}') into pai from public.notes n where n.id=new.target_id;
 if filho in (0,1,2,3,5,6,7) and pai is not null and pai>filho then raise exception 'hierarquia_incompativel'; end if;
 return new;
end $$;
revoke all on function public.codex_location_guard() from public,anon,authenticated;
create trigger codex_links_location_guard before insert on public.codex_links for each row execute function public.codex_location_guard();

-- Personagem de jogador (nota de personagem sem registro no Compêndio) que quem chama pode editar.
create function public.codex_own_character(p_campaign uuid,p_character uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and public.is_member(p_campaign) and exists(
  select 1 from public.notes n where n.id=p_character and n.campaign_id=p_campaign and n.kind='character' and n.deleted_at is null
   and (n.owner_id=auth.uid() or public.is_master(p_campaign))
   and not exists(select 1 from public.campaign_codex c where c.id=n.id))
$$;
revoke all on function public.codex_own_character(uuid,uuid) from public,anon,authenticated;

-- Naturalidade e residência atuais. O jogador recebe só o que ele próprio vinculou ou o que já foi revelado,
-- e o nome do local apenas quando o local é visível para ele.
create function public.codex_character_places(p_campaign uuid,p_character uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare mestre boolean;
begin
 if not public.codex_own_character(p_campaign,p_character) then raise exception 'sem_permissao' using errcode='42501'; end if;
 mestre:=public.is_master(p_campaign);
 return coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('kind',l.kind,'locationId',n.id,
     'title',case when mestre then n.title when public.codex_node_open(p_campaign,n.id,true) then public.codex_public_title(n.id) end)) order by l.kind,n.id)
  from public.codex_links l join public.campaign_codex c on c.id=l.target_id and c.category='location' and c.deleted_at is null
  join public.notes n on n.id=c.id
  where l.campaign_id=p_campaign and l.source_id=p_character and l.kind in ('originates','resident') and (mestre or l.by_owner or l.revealed)),'[]'::jsonb);
end $$;
revoke all on function public.codex_character_places(uuid,uuid) from public,anon;
grant execute on function public.codex_character_places(uuid,uuid) to authenticated;

-- Troca (ou limpa, com local nulo) a naturalidade ou a residência. O jogador só alcança local visível para ele e só
-- substitui o que ele mesmo criou; vínculos secretos do mestre permanecem. O vínculo novo nasce não revelado.
create function public.codex_character_place_set(p_campaign uuid,p_character uuid,p_kind text,p_location uuid) returns void
language plpgsql security definer set search_path='' as $$
declare mestre boolean;
begin
 if not public.codex_own_character(p_campaign,p_character) then raise exception 'sem_permissao' using errcode='42501'; end if;
 if p_kind not in ('originates','resident') or p_kind is null then raise exception 'vinculo_invalido'; end if;
 mestre:=public.is_master(p_campaign);
 perform 1 from public.notes where id=p_character for update;
 if p_location is not null then
  if not exists(select 1 from public.campaign_codex c where c.id=p_location and c.campaign_id=p_campaign and c.category='location' and c.deleted_at is null)
     or not (mestre or public.codex_node_open(p_campaign,p_location,true)) then raise exception 'local_indisponivel' using errcode='42501'; end if;
  if p_kind='originates' and exists(select 1 from public.notes n where n.id=p_location and n.meta#>>'{codex,type}' in ('Taverna','Bar','Hospedaria','Loja','Oficina'))
     then raise exception 'local_incompativel'; end if;
 end if;
 delete from public.codex_links l using public.campaign_codex c
  where l.campaign_id=p_campaign and l.source_id=p_character and l.kind=p_kind and c.id=l.target_id and c.category='location'
   and (mestre or l.by_owner) and l.target_id is distinct from p_location;
 if p_location is not null and not exists(select 1 from public.codex_links l where l.campaign_id=p_campaign and l.kind=p_kind
    and least(l.source_id,l.target_id)=least(p_character,p_location) and greatest(l.source_id,l.target_id)=greatest(p_character,p_location)) then
  insert into public.codex_links(campaign_id,source_id,target_id,kind,relation,inverse,revealed,by_owner)
  values(p_campaign,p_character,p_location,p_kind,
   case p_kind when 'resident' then 'Reside em' else 'Nasceu em' end,case p_kind when 'resident' then 'Habitante' else 'Natural de' end,false,not mestre);
 end if;
end $$;
revoke all on function public.codex_character_place_set(uuid,uuid,text,uuid) from public,anon;
grant execute on function public.codex_character_place_set(uuid,uuid,text,uuid) to authenticated;

-- Mesma edição atômica da 0023, aceitando cargo nos vínculos novos e a troca de cargo dos existentes.
create or replace function public.codex_save_edit(p_campaign uuid,p_entry uuid,p_version int,p_data jsonb,p_links jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare nid uuid; op jsonb; lid uuid; source_id uuid; target_id uuid; estado_atual text; referencia jsonb; referencias jsonb:='{}'::jsonb; rid uuid; token text;
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 if p_links is null or jsonb_typeof(p_links) is distinct from 'object'
   or exists(select 1 from jsonb_object_keys(p_links) k where k not in ('remover','adicionar','estado','referencias','cargos'))
   or jsonb_typeof(p_links->'remover') is distinct from 'array'
   or jsonb_typeof(p_links->'adicionar') is distinct from 'array' then raise exception 'vinculos_invalidos'; end if;
 if jsonb_array_length(p_links->'remover')>50 or jsonb_array_length(p_links->'adicionar')>50 or octet_length(p_links::text)>48000 then raise exception 'vinculos_invalidos'; end if;
 -- A função existente valida conteúdo, enquadramento, Storage, campanha e versão;
 -- a linha permanece bloqueada até o fim da mesma transação.
 nid:=public.codex_save(p_campaign,p_entry,p_version,p_data);
 for op in select value from jsonb_array_elements(p_links->'remover') loop
   if jsonb_typeof(op) is distinct from 'string' then raise exception 'vinculo_invalido'; end if;
   lid:=(op#>>'{}')::uuid;
   perform 1 from public.codex_links l where l.id=lid and l.campaign_id=p_campaign and nid in (l.source_id,l.target_id) for update;
   if not found then raise exception 'vinculo_invalido'; end if;
   perform public.codex_unlink(p_campaign,lid);
 end loop;
 if p_links ? 'referencias' then
   if jsonb_typeof(p_links->'referencias') is distinct from 'array' then raise exception 'referencias_invalidas'; end if;
   if jsonb_array_length(p_links->'referencias')>50 then raise exception 'referencias_invalidas'; end if;
   for referencia in select value from jsonb_array_elements(p_links->'referencias') loop
     token:=referencia->>'token';
     if jsonb_typeof(referencia) is distinct from 'object' or (select count(*) from jsonb_object_keys(referencia))<>2
       or token is null or length(token)>200 or token not like 'catalog:%'
       or jsonb_typeof(referencia->'data') is distinct from 'object'
       or referencia#>>'{data,category}' is distinct from 'item'
       or referencia#>>'{data,systemId}' is distinct from 'dnd5e-2014'
       or token is distinct from 'catalog:'||(referencia#>>'{data,definitionId}')
       or coalesce(referencia#>>'{data,imagePath}','')<>'' or coalesce(referencia#>>'{data,instanceId}','')<>''
       or not exists(select 1 from jsonb_array_elements(p_links->'adicionar') a where a->>'source'=token or a->>'target'=token)
       then raise exception 'referencia_invalida'; end if;
     select c.id into rid from public.campaign_codex c where c.campaign_id=p_campaign and c.deleted_at is null and c.category='item' and c.system_id='dnd5e-2014' and c.definition_id=referencia#>>'{data,definitionId}' limit 1;
     if rid is null then rid:=public.codex_save(p_campaign,null,0,(referencia->'data')||jsonb_build_object('registered',false)); end if;
     referencias:=referencias||jsonb_build_object(token,rid::text);
   end loop;
 end if;
 for op in select value from jsonb_array_elements(p_links->'adicionar') loop
   if jsonb_typeof(op) is distinct from 'object' or (select count(*) from jsonb_object_keys(op))<>3
     or not (op ?& array['source','target','relation']) or jsonb_typeof(op->'relation') is distinct from 'object'
     or exists(select 1 from jsonb_each(op->'relation') x where x.key not in ('kind','label','inverse','revealed','role'))
     or (op->'relation' ? 'role' and jsonb_typeof(op#>'{relation,role}') is distinct from 'string')
     or jsonb_typeof(op#>'{relation,kind}') is distinct from 'string'
     or jsonb_typeof(op#>'{relation,label}') is distinct from 'string'
     or jsonb_typeof(op#>'{relation,inverse}') is distinct from 'string'
     or (op->'relation' ? 'revealed' and jsonb_typeof(op#>'{relation,revealed}') is distinct from 'boolean')
     then raise exception 'vinculo_invalido'; end if;
   source_id:=coalesce(coalesce(referencias->>(op->>'source'),op->>'source')::uuid,nid); target_id:=coalesce(coalesce(referencias->>(op->>'target'),op->>'target')::uuid,nid);
   if source_id<>nid and target_id<>nid then raise exception 'vinculo_invalido'; end if;
   lid:=public.codex_link(p_campaign,source_id,target_id,op#>>'{relation,kind}',op#>>'{relation,label}',op#>>'{relation,inverse}',coalesce((op#>>'{relation,revealed}')::boolean,false));
   if btrim(coalesce(op#>>'{relation,role}',''))<>'' then perform public.codex_link_role(p_campaign,lid,op#>>'{relation,role}'); end if;
 end loop;
 if p_links ? 'cargos' then
   if jsonb_typeof(p_links->'cargos') is distinct from 'array' or jsonb_array_length(p_links->'cargos')>100 then raise exception 'cargos_invalidos'; end if;
   for op in select value from jsonb_array_elements(p_links->'cargos') loop
     if jsonb_typeof(op) is distinct from 'object' or jsonb_typeof(op->'id') is distinct from 'string' or jsonb_typeof(op->'role') is distinct from 'string' then raise exception 'cargos_invalidos'; end if;
     lid:=(op->>'id')::uuid;
     if not exists(select 1 from public.codex_links l where l.id=lid and l.campaign_id=p_campaign and nid in (l.source_id,l.target_id)) then raise exception 'vinculo_invalido'; end if;
     perform public.codex_link_role(p_campaign,lid,op->>'role');
   end loop;
 end if;
 if p_links ? 'estado' then
   if jsonb_typeof(p_links->'estado') is distinct from 'object'
     or (select count(*) from jsonb_object_keys(p_links->'estado'))<>2
     or not coalesce(p_links#>>'{estado,anterior}' in ('vivo','morto','desconhecido'),false)
     or not coalesce(p_links#>>'{estado,valor}' in ('vivo','morto','desconhecido'),false)
     then raise exception 'estado_invalido'; end if;
   select v.estado into estado_atual from public.character_life v where v.note_id=nid for update;
   if coalesce(estado_atual,'vivo') is distinct from p_links#>>'{estado,anterior}' then raise exception 'conflito_de_versao'; end if;
   perform public.character_life_set(p_campaign,nid,jsonb_build_object('estado',p_links#>>'{estado,valor}'),gen_random_uuid(),null);
 end if;
 return nid;
end $$;
commit;

-- Reversão: supabase/rollback/0024_identidades_relacoes_down.sql
