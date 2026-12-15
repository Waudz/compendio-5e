-- 0068: imagens da campanha saem do banco e vão para o Storage. APLICADA em produção em 15/12/2026; não reaplicar. Requer a 0062 e a 0063.
-- Motivo: em 12/12/2026 o plano gratuito passou do limite de 5 GB de tráfego. As imagens padrão, as galerias, a imagem do recipiente e a
-- dos serviços eram guardadas como texto (data URL em base64, até 400 mil caracteres cada) e desciam junto com cada leitura.
-- O que muda:
--  * bucket PÚBLICO `campaign-images`, um arquivo por imagem em `<campanha>/<sha256 do conteúdo>.<webp|png|jpg>`. O nome é o resumo
--    do próprio arquivo: não se adivinha, nunca muda (o navegador e a rede do Supabase guardam por 1 ano) e a mesma imagem vira um arquivo só.
--  * as colunas de imagem passam a aceitar também o endereço desse arquivo (`imagem_no_storage`); o que já está gravado continua valendo.
--  * `codex_image_move` (só o mestre): troca, nas tabelas da campanha, uma imagem antiga pelo endereço do arquivo já enviado. Antes guarda o
--    texto original em `private_ficha.imagens_movidas`, que a reversão usa para devolver tudo. Nenhuma imagem é apagada.
-- Aditiva: não altera dados ao aplicar. Quem move as imagens antigas é o próprio aplicativo do mestre, aos poucos, depois de aplicada.
-- Reversão: supabase/rollback/0068_imagens_no_storage_down.sql
begin;

-- ---------------------------------------------------------------- endereço aceito
create function private_ficha.imagem_no_storage(p text) returns boolean language sql immutable set search_path='' as $$
 select coalesce(length(p)<=400 and p ~ '^https://[^/[:space:]]+/storage/v1/object/public/campaign-images/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{64}\.(webp|png|jpg)$',false)
$$;
-- resumo sha256 (hex) do conteúdo de uma data URL; nulo para qualquer outra coisa
create function private_ficha.resumo_da_imagem(p text) returns text language sql immutable set search_path='' as $$
 select case when p like 'data:image/%;base64,%' then encode(sha256(decode(split_part(p,',',2),'base64')),'hex') end
$$;
revoke all on function private_ficha.imagem_no_storage(text),private_ficha.resumo_da_imagem(text) from public,anon,authenticated;

alter table public.campaign_discovery_images drop constraint campaign_discovery_images_image_check;
alter table public.campaign_discovery_images add constraint campaign_discovery_images_image_check
 check (image = 'nenhuma' or private_ficha.imagem_no_storage(image) or (length(image) <= 400000 and image ~ '^data:image/(webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$'));
alter table public.campaign_image_gallery drop constraint campaign_image_gallery_image_check;
alter table public.campaign_image_gallery add constraint campaign_image_gallery_image_check
 check (private_ficha.imagem_no_storage(image) or (length(image) <= 400000 and image ~ '^data:image/(webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$'));
alter table public.codex_storages drop constraint codex_storages_image_check;
alter table public.codex_storages add constraint codex_storages_image_check
 check (image is null or private_ficha.imagem_no_storage(image) or (length(image) <= 400000 and image ~ '^data:image/(webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$'));

-- serviços dos comércios: igual à 0063, só a imagem aceita também o endereço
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
   or (servico_ ? 'image' and (jsonb_typeof(servico_->'image')<>'string' or not (private_ficha.imagem_no_storage(servico_->>'image') or (length(servico_->>'image')<=1500000 and servico_->>'image' ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$'))))
   or jsonb_typeof(servico_->'price') is distinct from 'object' or jsonb_typeof(servico_->'price'->'v') is distinct from 'number'
   or coalesce(servico_->'price'->>'v','') !~ '^[0-9]{1,9}$' or coalesce(servico_->'price'->>'u','') not in ('cp','sp','ep','gp','pp') then raise exception 'servicos_invalidos'; end if;
 end loop;
 if (select count(distinct s->>'id') from jsonb_array_elements(new.services) s)<>jsonb_array_length(new.services) then raise exception 'servicos_invalidos'; end if;
 return new;
end $$;

-- ---------------------------------------------------------------- bucket e permissões
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('campaign-images','campaign-images',true,2097152,array['image/jpeg','image/png','image/webp']) on conflict(id) do nothing;
-- Leitura do arquivo é pública pelo endereço (bucket público). As políticas abaixo valem para a API autenticada: listar e enviar só na
-- pasta de uma campanha da qual se participa (enviar: só o mestre); apagar, só o mestre. Mesmo cuidado da 0006 com o cast dentro do CASE.
create policy campaign_images_select on storage.objects for select to authenticated
 using (bucket_id='campaign-images' and case when name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{64}\.(webp|png|jpg)$'
  then public.is_member(split_part(name,'/',1)::uuid) else false end);
create policy campaign_images_insert on storage.objects for insert to authenticated
 with check (bucket_id='campaign-images' and case when name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{64}\.(webp|png|jpg)$'
  then public.is_master(split_part(name,'/',1)::uuid) else false end);
create policy campaign_images_delete on storage.objects for delete to authenticated
 using (bucket_id='campaign-images' and case when name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{64}\.(webp|png|jpg)$'
  then public.is_master(split_part(name,'/',1)::uuid) else false end);

-- ---------------------------------------------------------------- cópia das imagens antigas e troca
create table private_ficha.imagens_movidas (
 campaign_id uuid not null references public.campaigns(id) on delete cascade,
 hash text not null check (hash ~ '^[0-9a-f]{64}$'),
 image text not null,
 moved_at timestamptz not null default now(),
 primary key (campaign_id,hash)
);
alter table private_ficha.imagens_movidas enable row level security;
revoke all on private_ficha.imagens_movidas from public,anon,authenticated;

create function public.codex_image_files_capability() returns boolean language sql stable security invoker set search_path='' as $$ select true $$;
revoke all on function public.codex_image_files_capability() from public,anon;
grant execute on function public.codex_image_files_capability() to authenticated;

-- Troca toda ocorrência (na campanha) da imagem antiga de resumo p_hash pelo endereço p_url, que precisa ser o arquivo dessa mesma
-- imagem, já enviado. Devolve quantos lugares mudaram (0 se não havia nada a trocar). Não mexe na versão do conteúdo dos recipientes.
create function public.codex_image_move(p_campaign uuid,p_hash text,p_url text) returns int
language plpgsql security definer set search_path='' as $$
declare caminho text; antiga text; n int:=0; k int;
begin
 perform private_ficha.mestre(p_campaign);
 if coalesce(p_hash,'') !~ '^[0-9a-f]{64}$' or not private_ficha.imagem_no_storage(p_url) then raise exception 'dados_invalidos'; end if;
 caminho:=substring(p_url from '/campaign-images/(.+)$');
 if caminho !~ ('^'||p_campaign::text||'/'||p_hash||'\.(webp|png|jpg)$') then raise exception 'dados_invalidos'; end if;
 if not exists(select 1 from storage.objects where bucket_id='campaign-images' and name=caminho) then raise exception 'arquivo_inexistente' using errcode='P0002'; end if;
 select x.image into antiga from (
   select image from public.campaign_discovery_images where campaign_id=p_campaign and image like 'data:%'
   union all select image from public.campaign_image_gallery where campaign_id=p_campaign and image like 'data:%'
   union all select image from public.codex_storages where campaign_id=p_campaign and image like 'data:%'
   union all select s->>'image' from public.codex_storages st cross join lateral jsonb_array_elements(st.services) s where st.campaign_id=p_campaign and s->>'image' like 'data:%'
  ) x where private_ficha.resumo_da_imagem(x.image)=p_hash limit 1;
 if antiga is null then return 0; end if;
 insert into private_ficha.imagens_movidas(campaign_id,hash,image) values(p_campaign,p_hash,antiga) on conflict do nothing;
 update public.campaign_discovery_images set image=p_url where campaign_id=p_campaign and image like 'data:%' and private_ficha.resumo_da_imagem(image)=p_hash;
 get diagnostics k=row_count; n:=n+k;
 update public.campaign_image_gallery set image=p_url where campaign_id=p_campaign and image like 'data:%' and private_ficha.resumo_da_imagem(image)=p_hash;
 get diagnostics k=row_count; n:=n+k;
 update public.codex_storages set image=p_url where campaign_id=p_campaign and image like 'data:%' and private_ficha.resumo_da_imagem(image)=p_hash;
 get diagnostics k=row_count; n:=n+k;
 update public.codex_storages st set services=(
   select jsonb_agg(case when s->>'image' like 'data:%' and private_ficha.resumo_da_imagem(s->>'image')=p_hash then jsonb_set(s,'{image}',to_jsonb(p_url)) else s end order by o)
   from jsonb_array_elements(st.services) with ordinality e(s,o))
  where st.campaign_id=p_campaign and exists(select 1 from jsonb_array_elements(st.services) s where s->>'image' like 'data:%' and private_ficha.resumo_da_imagem(s->>'image')=p_hash);
 get diagnostics k=row_count; n:=n+k;
 return n;
end $$;
revoke all on function public.codex_image_move(uuid,text,text) from public,anon;
grant execute on function public.codex_image_move(uuid,text,text) to authenticated;

commit;
