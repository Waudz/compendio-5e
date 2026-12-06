-- Reverte a 0039: devolve codex_item_images ao corpo da 0035 (qualquer membro lê a imagem de item pelo id).
begin;
create or replace function public.codex_item_images(p_campaign uuid,p_items text[],p_ids uuid[]) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_member(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 if coalesce(cardinality(p_items),0)>60 or coalesce(cardinality(p_ids),0)>60 then raise exception 'operacao_invalida' using errcode='23514'; end if;
 return coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',g.id,'itemId',case when g.is_default and g.item_id=any(coalesce(p_items,'{}')) then g.item_id end,'image',g.image)))
  from public.campaign_image_gallery g where g.campaign_id=p_campaign and g.tipo='Item'
   and (g.id=any(coalesce(p_ids,'{}')) or (g.is_default and g.item_id=any(coalesce(p_items,'{}'))))),'[]'::jsonb);
end $$;
commit;
