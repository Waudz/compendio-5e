-- 0055: o tipo "Bilhete" (0029) faltou na galeria de imagens criada pela 0034. PROPOSTA, NÃO APLICADA. Requer a 0034.
-- Só amplia a lista aceita na coluna tipo; não altera nem apaga dados.
begin;

do $$ begin
 if to_regclass('public.campaign_image_gallery') is null then raise exception 'migracao_0055_exige_0034'; end if;
end $$;

alter table public.campaign_image_gallery drop constraint campaign_image_gallery_tipo_check;
alter table public.campaign_image_gallery add constraint campaign_image_gallery_tipo_check
 check (tipo in ('Carta','Mapa','Livro','Bilhete','Diário encontrado','Documento','Item mágico','Artefato','Objeto relevante','Pista','Rumor','Segredo'));

commit;
