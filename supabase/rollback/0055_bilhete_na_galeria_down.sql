-- Reverte a 0055: volta à lista de tipos da 0035 (sem "Bilhete"). Não apaga imagens:
-- se a galeria já tiver imagens do tipo Bilhete, a reversão para com erro e nada muda.
begin;

do $$ begin
 if exists(select 1 from public.campaign_image_gallery where tipo='Bilhete') then
  raise exception 'rollback_0055_bloqueado: existem imagens do tipo Bilhete na galeria; mova-as para outro tipo antes de reverter';
 end if;
end $$;

alter table public.campaign_image_gallery drop constraint campaign_image_gallery_tipo_check;
alter table public.campaign_image_gallery add constraint campaign_image_gallery_tipo_check
 check (tipo in ('Carta','Mapa','Livro','Diário encontrado','Documento','Item mágico','Artefato','Objeto relevante','Pista','Rumor','Segredo','Item'));

commit;
