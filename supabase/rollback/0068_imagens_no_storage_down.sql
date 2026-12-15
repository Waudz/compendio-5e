-- Reverte a 0068: devolve às tabelas o texto original de cada imagem movida para o Storage (cópia em private_ficha.imagens_movidas),
-- volta as verificações da 0027/0034/0062/0063 e retira a função de troca e as permissões do bucket.
-- NÃO apaga nada: os arquivos do bucket `campaign-images`, o próprio bucket e a tabela de cópias ficam (apagar é passo à parte, com autorização).
-- Recusa (e não muda nada) se houver imagem enviada depois da 0068 sem cópia em texto: ela só existe no Storage, e voltar a verificação antiga
-- a perderia. Nesse caso, troque ou remova essas imagens no aplicativo antes.
begin;

do $$ begin
 if exists(
   select 1 from (
     select campaign_id,image from public.campaign_discovery_images
     union all select campaign_id,image from public.campaign_image_gallery
     union all select campaign_id,image from public.codex_storages
     union all select st.campaign_id,s->>'image' from public.codex_storages st cross join lateral jsonb_array_elements(st.services) s
   ) x
   where x.image like 'https://%/campaign-images/%'
     and not exists(select 1 from private_ficha.imagens_movidas m where m.campaign_id=x.campaign_id and m.hash=substring(x.image from '/([0-9a-f]{64})\.[a-z]+$'))
 ) then raise exception 'reversao_recusada: ha imagens enviadas depois da 0068 sem copia em texto'; end if;
end $$;

update public.campaign_discovery_images t set image=m.image from private_ficha.imagens_movidas m
 where t.image like 'https://%/campaign-images/%' and m.campaign_id=t.campaign_id and m.hash=substring(t.image from '/([0-9a-f]{64})\.[a-z]+$');
update public.campaign_image_gallery t set image=m.image from private_ficha.imagens_movidas m
 where t.image like 'https://%/campaign-images/%' and m.campaign_id=t.campaign_id and m.hash=substring(t.image from '/([0-9a-f]{64})\.[a-z]+$');
update public.codex_storages t set image=m.image from private_ficha.imagens_movidas m
 where t.image like 'https://%/campaign-images/%' and m.campaign_id=t.campaign_id and m.hash=substring(t.image from '/([0-9a-f]{64})\.[a-z]+$');
update public.codex_storages st set services=(
  select jsonb_agg(case when s->>'image' like 'https://%/campaign-images/%' then jsonb_set(s,'{image}',to_jsonb(
    (select m.image from private_ficha.imagens_movidas m where m.campaign_id=st.campaign_id and m.hash=substring(s->>'image' from '/([0-9a-f]{64})\.[a-z]+$')))) else s end order by o)
  from jsonb_array_elements(st.services) with ordinality e(s,o))
 where exists(select 1 from jsonb_array_elements(st.services) s where s->>'image' like 'https://%/campaign-images/%');

alter table public.campaign_discovery_images drop constraint campaign_discovery_images_image_check;
alter table public.campaign_discovery_images add constraint campaign_discovery_images_image_check
 check (image = 'nenhuma' or (length(image) <= 400000 and image ~ '^data:image/(webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$'));
alter table public.campaign_image_gallery drop constraint campaign_image_gallery_image_check;
alter table public.campaign_image_gallery add constraint campaign_image_gallery_image_check
 check (length(image) <= 400000 and image ~ '^data:image/(webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$');
alter table public.codex_storages drop constraint codex_storages_image_check;
alter table public.codex_storages add constraint codex_storages_image_check
 check (image is null or (length(image) <= 400000 and image ~ '^data:image/(webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$'));

create or replace function private_ficha.validar_comercio() returns trigger
language plpgsql security invoker set search_path='' as $$
declare servico_ jsonb;
begin
 if cardinality(new.unlimited)>500 then raise exception 'estoque_invalido'; end if;
 if new.kind<>'estoque' and (cardinality(new.unlimited)>0 or new.services<>'[]'::jsonb) then raise exception 'somente_comercio'; end if;
 -- Uma mercadoria removida deixa de ser ilimitada. Nenhum atributo é acrescentado ao exemplar transportado.
 new.unlimited:=array(select distinct id from unnest(new.unlimited) id where exists(select 1 from jsonb_array_elements(new.items) i where i->>'id'=id));
 if exists(select 1 from jsonb_array_elements(new.items) i where i->>'id'=any(new.unlimited) and
   (not exists(select 1 from private_ficha.commercial_common_items c where c.item_id=i->>'itemId')
    or i ?| array['proprio','objectId','baseItemId','raridade','efeitos','gasto','sintonia'])) then raise exception 'ilimitado_somente_mundano'; end if;
 if jsonb_typeof(new.services) is distinct from 'array' or jsonb_array_length(new.services)>100 or octet_length(new.services::text)>2000000 then raise exception 'servicos_invalidos'; end if;
 for servico_ in select * from jsonb_array_elements(new.services) loop
  if jsonb_typeof(servico_->'name') is distinct from 'string' or jsonb_typeof(servico_->'category') is distinct from 'string' or jsonb_typeof(servico_->'unit') is distinct from 'string' or jsonb_typeof(servico_->'id') is distinct from 'string' or jsonb_typeof(servico_)<>'object' or exists(select 1 from jsonb_object_keys(servico_) k where k not in ('id','catalogId','name','category','description','price','unit','image'))
   or coalesce(servico_->>'id','') !~ '^[a-z0-9-]{1,80}$' or length(btrim(coalesce(servico_->>'name',''))) not between 1 and 120
   or length(btrim(coalesce(servico_->>'category',''))) not between 1 and 80 or length(btrim(coalesce(servico_->>'unit',''))) not between 1 and 80
   or length(coalesce(servico_->>'description',''))>8000 or length(coalesce(servico_->>'catalogId',''))>200
   or (servico_ ? 'image' and (jsonb_typeof(servico_->'image')<>'string' or length(servico_->>'image')>1500000 or servico_->>'image' !~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$'))
   or jsonb_typeof(servico_->'price') is distinct from 'object' or jsonb_typeof(servico_->'price'->'v') is distinct from 'number'
   or coalesce(servico_->'price'->>'v','') !~ '^[0-9]{1,9}$' or coalesce(servico_->'price'->>'u','') not in ('cp','sp','ep','gp','pp') then raise exception 'servicos_invalidos'; end if;
 end loop;
 if (select count(distinct s->>'id') from jsonb_array_elements(new.services) s)<>jsonb_array_length(new.services) then raise exception 'servicos_invalidos'; end if;
 return new;
end $$;

drop function if exists public.codex_image_move(uuid,text,text);
drop function if exists public.codex_image_files_capability();
drop policy if exists campaign_images_select on storage.objects;
drop policy if exists campaign_images_insert on storage.objects;
drop policy if exists campaign_images_delete on storage.objects;
drop function if exists private_ficha.imagem_no_storage(text);
-- private_ficha.resumo_da_imagem e private_ficha.imagens_movidas ficam, para conferência.

commit;
