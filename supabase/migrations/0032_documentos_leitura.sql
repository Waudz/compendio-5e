-- 0032 — documentos: posse não é permissão de leitura (só o documento Liberado é lido) e os antigos registros informativos
-- (Pista, Rumor, Segredo, sem tipo) passam a ser documentos. Nenhum dado é alterado. Requer 0029.
-- Reversão em supabase/rollback/0032_documentos_leitura_down.sql.
begin;
do $$ begin
 if to_regprocedure('public.codex_documents(uuid)') is null then raise exception 'migracao_0032_exige_0029'; end if;
end $$;

create or replace function private_ficha.eh_documento(p_entry uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.campaign_codex c join public.notes n on n.id=c.id
  where c.id=p_entry and c.category='discovery' and c.deleted_at is null and n.deleted_at is null
   and coalesce(n.meta#>>'{codex,type}','') not in ('Item mágico','Artefato','Objeto relevante','Item'))
$$;

create or replace function public.codex_documents(p_campaign uuid) returns jsonb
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
   and (mestre or c.visible)),'[]'::jsonb);
end $$;

create or replace function public.codex_asset_access(p_name text,p_write boolean) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare cid uuid; eid uuid;
begin
 if p_name !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
 cid:=split_part(p_name,'/',1)::uuid; eid:=split_part(p_name,'/',2)::uuid;
 return exists(select 1 from public.campaign_codex c where c.id=eid and c.campaign_id=cid and c.deleted_at is null
 and (public.is_master(cid) or (not p_write and (c.image_path=p_name or c.cover_path=p_name)
   and 'image'=any(c.revealed) and public.codex_visible(eid))));
end $$;

commit;
