-- 0089 (NÃO aplicada): entregar de novo o mesmo item soma na linha que já existe, em vez de criar outra linha.
-- Só vale para exemplares realmente iguais (mesmo item, mesma aparência, nome, descrição, sintonia, raridade e efeitos, não equipado).
-- Não altera nenhum dado existente; linhas já duplicadas continuam como estão. Reverter: 0089_..._down.sql (volta à função da 0054).
begin;
create or replace function public.codex_grant_item(p_campaign uuid,p_character uuid,p_definition_id text,p_quantity integer,p_mask jsonb,p_operation uuid) returns void
language plpgsql security definer set search_path='' as $$
declare s public.character_sheets; d jsonb; item_id text; unidade jsonb; novos jsonb:='[]'::jsonb; base_id text; imagem text:=nullif(p_mask->>'imageId',''); lista jsonb; alvo_idx int; oculto boolean:=p_mask is not null and coalesce(p_mask->>'identificado','')<>'true';
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 if p_operation is null or p_quantity is null or p_quantity not between 1 and 1000 or (p_mask is not null and coalesce(p_mask->>'identificado','')<>'true' and p_quantity>20)
   or coalesce(p_definition_id,'') !~ '^[a-z0-9]+([.-][a-z0-9]+)*$' or length(p_definition_id)>200 or p_definition_id like 'unid-%' then
  raise exception 'operacao_invalida' using errcode='23514'; end if;
 if p_definition_id like 'custom-%' and not exists(select 1 from public.campaign_definitions x where x.campaign_id=p_campaign and x.kind='item' and x.definition_id=p_definition_id) then
  raise exception 'definicao_inexistente' using errcode='P0002'; end if;
 select * into s from public.character_sheets c where c.character_id=p_character and c.campaign_id=p_campaign for update;
 if not found then raise exception 'destino_invalido' using errcode='P0002'; end if;
 if p_operation::text=any(s.operacoes) then return; end if;
 base_id:=nullif(p_mask->>'baseItemId','');
 if base_id is not null and (base_id !~ '^[a-z0-9]+([.-][a-z0-9]+)*$' or length(base_id)>200) then raise exception 'operacao_invalida' using errcode='23514'; end if;
 if imagem is not null and not exists(select 1 from public.campaign_image_gallery g where g.id=case when imagem ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then imagem::uuid end and g.campaign_id=p_campaign and g.tipo='Item') then raise exception 'imagem_indisponivel' using errcode='P0002'; end if;
 for n in 1..case when not oculto then 1 else p_quantity end loop
  item_id:=case when not oculto then p_definition_id else private_ficha.mascarar(p_campaign,p_definition_id,p_mask-'baseItemId'-'identificado'-'imageId'-'customName'-'description'-'sintonia'-'raridade'-'efeitos') end;
  unidade:=jsonb_strip_nulls(jsonb_build_object('id',gen_random_uuid()::text,'itemId',item_id,'quantity',case when not oculto then p_quantity else 1 end,'equipped',false,'origin','acquired','baseItemId',base_id,'imageId',imagem,
    -- 0054: sintonização, raridade e efeitos deste exemplar (valem também depois de identificado)
    'sintonia',case when jsonb_typeof(p_mask->'sintonia')='boolean' then p_mask->'sintonia' end,
    'raridade',case when p_mask->>'raridade' in ('common','uncommon','rare','very-rare','legendary','artifact') then p_mask->>'raridade' end,
    'efeitos',nullif(left(p_mask->>'efeitos',10000),''),
    -- 0053: personalização do exemplar, só quando entregue identificado
    'customName',case when not oculto then nullif(left(btrim(p_mask->>'customName'),120),'') end,
    'description',case when not oculto then nullif(left(p_mask->>'description',10001),'') end));
  novos:=novos||jsonb_build_array(unidade);
 end loop;
 -- 0089: entrega idêntica (mesmo item, mesma aparência/propriedades, sem equipar) soma na linha que já existe
 lista:=private_ficha.lista(s.draft->'inventory');
 if not oculto then
  alvo_idx:=(select (t.n-1)::int from jsonb_array_elements(lista) with ordinality t(e,n)
    where jsonb_typeof(t.e->'quantity')='number' and (t.e->>'quantity') ~ '^[0-9]{1,7}$' and (t.e->>'quantity')::int+p_quantity<=1000000
      and (t.e-'id'-'quantity')=((novos->0)-'id'-'quantity') order by t.n limit 1);
 end if;
 if alvo_idx is not null then
  lista:=jsonb_set(lista,array[alvo_idx::text,'quantity'],to_jsonb((lista->alvo_idx->>'quantity')::int+p_quantity));
  item_id:=p_definition_id;
  d:=jsonb_set(s.draft,'{inventory}',lista);
 else
  d:=jsonb_set(s.draft,'{inventory}',lista||novos);
 end if;
 d:=private_ficha.com_movimento(d,'Recebeu '||p_quantity||'× {item} do mestre',item_id);
 perform private_ficha.gravar(p_character,d,p_operation,'transferencia');
end $$;
commit;
