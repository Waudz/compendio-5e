-- Reverte a 0034. As imagens da galeria são apagadas; os padrões já aplicados (campaign_discovery_images) continuam.
begin;
drop function public.codex_gallery_remove(uuid,uuid);
drop function public.codex_gallery_default(uuid,text,uuid);
drop function public.codex_gallery_rename(uuid,uuid,text);
drop function public.codex_gallery_add(uuid,text,text,text,boolean);
drop function public.codex_gallery_list(uuid);
drop function public.codex_gallery_capability();
drop table public.campaign_image_gallery;
commit;
