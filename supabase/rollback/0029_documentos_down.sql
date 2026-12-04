-- Somente com autorização e backup. Documentos já adicionados permanecem nos inventários e as liberações continuam como estão.
-- Falha de propósito se houver registro ou imagem do tipo 'Bilhete' (mude o tipo antes).
begin;
drop trigger character_sheets_zz_documentos on public.character_sheets;
drop function private_ficha.liberar_entregues();
drop function public.codex_document_take(uuid,uuid,uuid,uuid);
drop function public.codex_document_release(uuid,uuid,boolean);
drop function public.codex_documents(uuid);

create or replace function public.codex_asset_access(p_name text,p_write boolean) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare cid uuid; eid uuid;
begin
 if p_name !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
 cid:=split_part(p_name,'/',1)::uuid; eid:=split_part(p_name,'/',2)::uuid;
 return exists(select 1 from public.campaign_codex c where c.id=eid and c.campaign_id=cid and c.deleted_at is null
 and (public.is_master(cid) or (not p_write and (c.image_path=p_name or c.cover_path=p_name) and 'image'=any(c.revealed) and public.codex_visible(eid))));
end $$;

drop function private_ficha.liberar_documento(uuid,boolean);
drop function private_ficha.documento_com(uuid);
drop function private_ficha.eh_documento(uuid);

alter table public.campaign_codex drop constraint campaign_codex_cover_type_check;
alter table public.campaign_codex add constraint campaign_codex_cover_type_check
 check (cover_type is null or cover_type in ('Carta','Mapa','Livro','Diário encontrado','Documento','Item mágico','Artefato','Objeto relevante','Pista','Rumor','Segredo','nenhuma'));
alter table public.campaign_discovery_images drop constraint campaign_discovery_images_tipo_check;
alter table public.campaign_discovery_images add constraint campaign_discovery_images_tipo_check
 check (tipo in ('Carta','Mapa','Livro','Diário encontrado','Documento','Item mágico','Artefato','Objeto relevante','Pista','Rumor','Segredo'));
commit;
