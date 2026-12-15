-- 0055: o tipo "Bilhete" (0029) faltou na galeria de imagens criada pela 0034. PROPOSTA, NÃO APLICADA. Requer a 0034 e a 0035.
-- Só amplia a lista aceita na coluna tipo; não altera nem apaga dados. Mantém o tipo 'Item' que a 0035 acrescentou
-- (a primeira versão desta proposta o retirava e quebrava a galeria de itens; corrigido em 15/12/2026).
begin;

do $$ begin
 if to_regclass('public.campaign_image_gallery') is null or not exists(select 1 from information_schema.columns where table_schema='public' and table_name='campaign_image_gallery' and column_name='item_id') then raise exception 'migracao_0055_exige_0034_e_0035'; end if;
end $$;

alter table public.campaign_image_gallery drop constraint campaign_image_gallery_tipo_check;
alter table public.campaign_image_gallery add constraint campaign_image_gallery_tipo_check
 check (tipo in ('Carta','Mapa','Livro','Bilhete','Diário encontrado','Documento','Item mágico','Artefato','Objeto relevante','Pista','Rumor','Segredo','Item'));

commit;
