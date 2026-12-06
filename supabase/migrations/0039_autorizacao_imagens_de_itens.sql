-- 0039: restringe codex_item_images (0035) à posse. PROPOSTA, NÃO APLICADA. Requer a 0035. Só troca o corpo de uma função (create or replace).
-- Antes: qualquer membro lia qualquer imagem de item da campanha pelo id. Agora o jogador só recebe a imagem cujo id está num exemplar
-- de uma ficha dele, e o padrão de um item que ele tem na ficha ou que a campanha já conhece (campaign_known_items). O mestre lê tudo.
begin;

create or replace function public.codex_item_images(p_campaign uuid,p_items text[],p_ids uuid[]) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare mestre boolean; itens text[]:=coalesce(p_items,'{}'); ids uuid[]:=coalesce(p_ids,'{}');
begin
 if auth.uid() is null or not public.is_member(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 if cardinality(itens)>60 or cardinality(ids)>60 then raise exception 'operacao_invalida' using errcode='23514'; end if;
 mestre:=public.is_master(p_campaign);
 return coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',g.id,'itemId',case when g.is_default and g.item_id=any(itens) then g.item_id end,'image',g.image)))
  from public.campaign_image_gallery g where g.campaign_id=p_campaign and g.tipo='Item'
   and ((g.id=any(ids) and (mestre or exists(select 1 from public.character_sheets s, jsonb_array_elements(private_ficha.lista(s.draft->'inventory')) e
         where s.campaign_id=p_campaign and s.owner_id=auth.uid() and e->>'imageId'=g.id::text)))
     or (g.is_default and g.item_id=any(itens) and (mestre or exists(select 1 from public.campaign_known_items k where k.campaign_id=p_campaign and k.definition_id=g.item_id)
         or exists(select 1 from public.character_sheets s, jsonb_array_elements(private_ficha.lista(s.draft->'inventory')) e
         where s.campaign_id=p_campaign and s.owner_id=auth.uid() and e->>'itemId'=g.item_id))))),'[]'::jsonb);
end $$;

commit;
-- Reversão: re-aplicar o corpo de codex_item_images da 0035.
