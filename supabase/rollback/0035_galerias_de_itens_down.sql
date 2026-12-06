-- Reverte a 0035: apaga as imagens de itens e a coluna item_id. As funções reescritas voltam a ignorar imageId nos exemplares
-- (re-aplique os blocos de codex_npc_inventory_check, codex_trade, codex_grant_item e codex_loot_deliver das migrações 0027, 0033 e 0028 se precisar).
-- Atenção: antes, remova imageId dos itens com depósitos/inventários de NPC, pois a verificação antiga recusa a chave.
begin;
drop function public.codex_item_images(uuid,text[],uuid[]);
drop function public.codex_item_gallery_default(uuid,text,uuid);
drop function public.codex_item_gallery_add(uuid,text,text,text,boolean);
drop function public.codex_item_gallery_capability();
delete from public.campaign_image_gallery where tipo='Item';
drop index public.campaign_image_gallery_item;
drop index public.campaign_image_gallery_padrao;
create unique index campaign_image_gallery_padrao on public.campaign_image_gallery(campaign_id,tipo) where is_default;
alter table public.campaign_image_gallery drop constraint campaign_image_gallery_item_coerente;
alter table public.campaign_image_gallery drop constraint campaign_image_gallery_tipo_check;
alter table public.campaign_image_gallery add constraint campaign_image_gallery_tipo_check check (tipo in ('Carta','Mapa','Livro','Diário encontrado','Documento','Item mágico','Artefato','Objeto relevante','Pista','Rumor','Segredo'));
alter table public.campaign_image_gallery drop column item_id;
commit;
