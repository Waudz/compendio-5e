-- 0029 — PROPOSTA, NÃO APLICADA. Requer 0028. Aplicar somente com autorização do responsável, seguindo docs/APLICAR-0029.md.
-- Documentos (antes "Descobertas") são os mesmos registros e exemplares; muda só quem pode lê-los e como são adquiridos:
-- 1) liberação binária (Liberado / Não liberado) pelo mestre; 2) quem está com o exemplar lê o conteúdo mesmo sem liberação;
-- 3) o jogador acrescenta ao próprio inventário um documento liberado e sem dono; 4) tipo "Bilhete".
-- As observações privadas do mestre (meta.secret) nunca saem por estas funções. Aditiva: nenhum dado existente é alterado.
-- Reversão em supabase/rollback/0029_documentos_down.sql.
begin;
do $$ begin
 if to_regprocedure('public.codex_open_items_capability()') is null then raise exception 'migracao_0029_exige_0028'; end if;
 if to_regprocedure('public.codex_documents(uuid)') is not null then raise exception 'migracao_0029_ja_aplicada'; end if;
end $$;

alter table public.campaign_codex drop constraint campaign_codex_cover_type_check;
alter table public.campaign_codex add constraint campaign_codex_cover_type_check
 check (cover_type is null or cover_type in ('Carta','Mapa','Livro','Bilhete','Diário encontrado','Documento','Item mágico','Artefato','Objeto relevante','Pista','Rumor','Segredo','nenhuma'));
alter table public.campaign_discovery_images drop constraint campaign_discovery_images_tipo_check;
alter table public.campaign_discovery_images add constraint campaign_discovery_images_tipo_check
 check (tipo in ('Carta','Mapa','Livro','Bilhete','Diário encontrado','Documento','Item mágico','Artefato','Objeto relevante','Pista','Rumor','Segredo'));

create function private_ficha.eh_documento(p_entry uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.campaign_codex c join public.notes n on n.id=c.id
  where c.id=p_entry and c.category='discovery' and c.deleted_at is null and n.deleted_at is null
   and n.meta#>>'{codex,type}' in ('Carta','Mapa','Livro','Bilhete','Diário encontrado','Documento'))
$$;
revoke all on function private_ficha.eh_documento(uuid) from public,anon,authenticated;

-- personagens de quem pergunta (o mestre: qualquer ficha ou NPC) que estão com o exemplar
create function private_ficha.documento_com(p_entry uuid) returns setof uuid language sql stable security definer set search_path='' as $$
 select distinct o.holder from public.campaign_codex c
  cross join lateral private_ficha.objeto_onde(c.campaign_id,c.object_instance,c.object_definition_id) o
  where c.id=p_entry and c.object_definition_id is not null
   and (public.is_master(c.campaign_id) or (not o.npc and exists(select 1 from public.character_sheets s where s.character_id=o.holder and s.owner_id=auth.uid())))
$$;
revoke all on function private_ficha.documento_com(uuid) from public,anon,authenticated;

create function public.codex_documents(p_campaign uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare mestre boolean;
begin
 if auth.uid() is null or not public.is_member(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 mestre:=public.is_master(p_campaign);
 return coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('entryId',c.id,'objectId',c.object_instance,'definitionId',c.object_definition_id,
   'title',n.title,'type',n.meta#>>'{codex,type}','content',public.codex_refs_json(c.campaign_id,n.content),
   -- autoria: o texto livre ou o título público do registro ligado (nunca o nome oculto de outro registro)
   'people',(select jsonb_object_agg(p.papel,p.nome) from (select k.papel,coalesce(
       (select case when mestre or public.codex_node_open(p_campaign,l.target_id,true) then coalesce(public.codex_public_title(l.target_id),(select x.title from public.notes x where x.id=l.target_id)) end
          from public.codex_links l where l.campaign_id=p_campaign and l.source_id=c.id and l.kind=k.papel limit 1),
       nullif(btrim(public.codex_refs_json(c.campaign_id,n.meta#>array['codex',k.papel])#>>'{}'),'')) nome
     from unnest(array['author','recipient','creator']) k(papel)) p where p.nome is not null),
   'coverType',c.cover_type,'coverPath',c.cover_path,'coverItem',c.cover_item,'imagePath',c.image_path,'framing',n.meta->'framing',
   'released',c.visible,'owner',(select case when mestre or public.codex_node_open(p_campaign,o.holder,true) then coalesce(public.codex_public_title(o.holder),(select x.title from public.notes x where x.id=o.holder)) else 'outro personagem' end
       from private_ficha.objeto_onde(p_campaign,c.object_instance,c.object_definition_id) o where c.object_definition_id is not null limit 1),
   'holders',coalesce((select jsonb_agg(h) from private_ficha.documento_com(c.id) h),'[]'::jsonb))) order by n.title,c.id)
  from public.campaign_codex c join public.notes n on n.id=c.id
  where c.campaign_id=p_campaign and private_ficha.eh_documento(c.id)
   and (mestre or c.visible or exists(select 1 from private_ficha.documento_com(c.id)))),'[]'::jsonb);
end $$;
revoke all on function public.codex_documents(uuid) from public,anon;
grant execute on function public.codex_documents(uuid) to authenticated;

-- liberação binária: tudo o que é conteúdo do documento, ou nada. Posse não muda.
create function private_ficha.liberar_documento(p_entry uuid,p_released boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 update public.campaign_codex set visible=p_released,registered=registered or p_released,version=version+1,
   revealed=case when p_released then array['author','context','creator','description','image','name','origin','purpose','recipient','type'] else '{}'::text[] end
  where id=p_entry;
 update public.codex_links set revealed=p_released where source_id=p_entry and kind in ('author','recipient','creator');
 perform public.codex_announce(p_entry);
end $$;
revoke all on function private_ficha.liberar_documento(uuid,boolean) from public,anon,authenticated;

create function public.codex_document_release(p_campaign uuid,p_entry uuid,p_released boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 if p_released is null or not private_ficha.eh_documento(p_entry) then raise exception 'dados_invalidos'; end if;
 if not exists(select 1 from public.campaign_codex where id=p_entry and campaign_id=p_campaign) then raise exception 'dados_invalidos'; end if;
 perform private_ficha.liberar_documento(p_entry,p_released);
end $$;
revoke all on function public.codex_document_release(uuid,uuid,boolean) from public,anon;
grant execute on function public.codex_document_release(uuid,uuid,boolean) to authenticated;

-- o jogador pega um documento liberado e sem dono; se outro personagem está com ele, vale a transferência (nunca é retirado daqui)
create function public.codex_document_take(p_campaign uuid,p_entry uuid,p_character uuid,p_operation uuid) returns void
language plpgsql security definer set search_path='' as $$
declare c public.campaign_codex; s public.character_sheets; item jsonb; dono uuid;
begin
 if auth.uid() is null or not public.is_member(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 if p_operation is null then raise exception 'operacao_invalida' using errcode='23514'; end if;
 s:=private_ficha.travar(p_character);
 if s.campaign_id<>p_campaign then raise exception 'ficha_nao_encontrada' using errcode='P0002'; end if;
 if p_operation::text=any(s.operacoes) then return; end if;
 -- a linha travada impede duas aquisições simultâneas do mesmo exemplar
 select * into c from public.campaign_codex where id=p_entry and campaign_id=p_campaign for update;
 if c.id is null or not private_ficha.eh_documento(c.id) or not (c.visible or public.is_master(p_campaign)) then raise exception 'documento_nao_liberado' using errcode='42501'; end if;
 if c.object_definition_id is null then raise exception 'objeto_inexistente' using errcode='P0002'; end if;
 perform private_ficha.nome_generico(p_campaign,c.id,(select title from public.notes where id=c.id));
 if c.object_instance is null then
  c.object_instance:=gen_random_uuid()::text;
  update public.campaign_codex set object_instance=c.object_instance where id=c.id;
 end if;
 select o.holder into dono from private_ficha.objeto_onde(p_campaign,c.object_instance,c.object_definition_id) o limit 1;
 if dono=p_character then return; end if;
 if dono is not null then raise exception 'documento_com_outro_dono'; end if;
 select sl.item into item from private_ficha.objetos_soltos sl where sl.campaign_id=p_campaign and sl.object_instance=c.object_instance;
 delete from private_ficha.objetos_soltos sl where sl.campaign_id=p_campaign and sl.object_instance=c.object_instance;
 item:=(coalesce(item,jsonb_build_object('itemId',c.object_definition_id))-'attuned')
   ||jsonb_build_object('id',gen_random_uuid()::text,'quantity',1,'equipped',false,'origin','acquired','objectId',c.object_instance);
 perform private_ficha.gravar(p_character,private_ficha.com_movimento(jsonb_set(s.draft,'{inventory}',private_ficha.lista(s.draft->'inventory')||jsonb_build_array(item)),'Adicionado: {item}',item->>'itemId'),p_operation,'transferencia');
end $$;
revoke all on function public.codex_document_take(uuid,uuid,uuid,uuid) from public,anon;
grant execute on function public.codex_document_take(uuid,uuid,uuid,uuid) to authenticated;

-- documento que chega a um personagem de jogador (entrega, transferência, loot, aquisição) fica Liberado para a campanha.
-- Só o que ENTRA na ficha conta: salvar de novo, descartar ou perder não libera nem revoga. NPCs não têm ficha aqui.
-- Adiada para o fim da própria transação, quando o exemplar já está gravado no registro.
create function private_ficha.liberar_entregues() returns trigger language plpgsql security definer set search_path='' as $$
declare doc uuid;
begin
 for doc in select c.id from public.campaign_codex c
   where c.campaign_id=new.campaign_id and not c.visible and c.object_instance in (
     select i->>'objectId' from jsonb_array_elements(private_ficha.lista(new.draft->'inventory')) i where i ? 'objectId'
     except select i->>'objectId' from jsonb_array_elements(private_ficha.lista(case when tg_op='UPDATE' then old.draft->'inventory' end)) i)
   and private_ficha.eh_documento(c.id)
 loop
  perform private_ficha.liberar_documento(doc,true);
 end loop;
 return null;
end $$;
revoke all on function private_ficha.liberar_entregues() from public,anon,authenticated;
create constraint trigger character_sheets_zz_documentos after insert or update of draft on public.character_sheets
 deferrable initially deferred for each row execute function private_ficha.liberar_entregues();

-- a imagem do documento também é lida por quem está com o exemplar
create or replace function public.codex_asset_access(p_name text,p_write boolean) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare cid uuid; eid uuid;
begin
 if p_name !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
 cid:=split_part(p_name,'/',1)::uuid; eid:=split_part(p_name,'/',2)::uuid;
 return exists(select 1 from public.campaign_codex c where c.id=eid and c.campaign_id=cid and c.deleted_at is null
 and (public.is_master(cid) or (not p_write and (c.image_path=p_name or c.cover_path=p_name)
   and (('image'=any(c.revealed) and public.codex_visible(eid))
     or (public.is_member(cid) and private_ficha.eh_documento(eid) and exists(select 1 from private_ficha.documento_com(eid)))))));
end $$;

commit;
