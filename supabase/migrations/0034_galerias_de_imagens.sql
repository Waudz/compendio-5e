-- 0034: galerias de imagens por tipo de Descoberta/documento. PROPOSTA, NÃO APLICADA. Requer a 0027 (campaign_discovery_images).
-- Aditiva: uma tabela e funções novas. O padrão de cada tipo continua em campaign_discovery_images (nada muda para quem lê);
-- a galeria guarda as imagens nomeadas e marca qual delas é o padrão. Só o mestre grava; todos os membros leem a lista pelo padrão.
begin;

create table public.campaign_image_gallery (
 id uuid primary key default gen_random_uuid(),
 campaign_id uuid not null references public.campaigns(id) on delete cascade,
 tipo text not null check (tipo in ('Carta','Mapa','Livro','Diário encontrado','Documento','Item mágico','Artefato','Objeto relevante','Pista','Rumor','Segredo')),
 name text not null check (length(btrim(name)) between 1 and 80),
 image text not null check (length(image) <= 400000 and image ~ '^data:image/(webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$'),
 is_default boolean not null default false,
 created_at timestamptz not null default now()
);
create unique index campaign_image_gallery_padrao on public.campaign_image_gallery(campaign_id,tipo) where is_default;
create index campaign_image_gallery_tipo on public.campaign_image_gallery(campaign_id,tipo);
alter table public.campaign_image_gallery enable row level security;
revoke all on public.campaign_image_gallery from public,anon,authenticated;

create function public.codex_gallery_capability() returns boolean language sql stable security invoker set search_path='' as $$ select true $$;
revoke all on function public.codex_gallery_capability() from public,anon;
grant execute on function public.codex_gallery_capability() to authenticated;

-- A galeria (com as imagens) é do mestre: o jogador só recebe o padrão já aplicado, como antes.
create function public.codex_gallery_list(p_campaign uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'tipo',g.tipo,'name',g.name,'image',g.image,'isDefault',g.is_default) order by g.tipo,g.created_at) from public.campaign_image_gallery g where g.campaign_id=p_campaign),'[]'::jsonb);
end $$;
revoke all on function public.codex_gallery_list(uuid) from public,anon;
grant execute on function public.codex_gallery_list(uuid) to authenticated;

create function public.codex_gallery_add(p_campaign uuid,p_tipo text,p_name text,p_image text,p_default boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare id_ uuid;
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 if (select count(*) from public.campaign_image_gallery where campaign_id=p_campaign and tipo=p_tipo)>=40 or (select count(*) from public.campaign_image_gallery where campaign_id=p_campaign)>=300 then raise exception 'limite_da_galeria'; end if;
 insert into public.campaign_image_gallery(campaign_id,tipo,name,image) values(p_campaign,p_tipo,btrim(p_name),p_image) returning id into id_;
 if coalesce(p_default,false) then perform public.codex_gallery_default(p_campaign,p_tipo,id_); end if;
 return id_;
end $$;
revoke all on function public.codex_gallery_add(uuid,text,text,text,boolean) from public,anon;
grant execute on function public.codex_gallery_add(uuid,text,text,text,boolean) to authenticated;

create function public.codex_gallery_rename(p_campaign uuid,p_id uuid,p_name text) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 update public.campaign_image_gallery set name=btrim(p_name) where id=p_id and campaign_id=p_campaign;
 if not found then raise exception 'imagem_indisponivel' using errcode='P0002'; end if;
end $$;
revoke all on function public.codex_gallery_rename(uuid,uuid,text) from public,anon;
grant execute on function public.codex_gallery_rename(uuid,uuid,text) to authenticated;

-- Define (ou, com p_id nulo, retira) o padrão do tipo: a imagem vai também para campaign_discovery_images, que é o que todos leem.
-- Instâncias com imagem própria não mudam: elas guardam a própria capa.
create function public.codex_gallery_default(p_campaign uuid,p_tipo text,p_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare img text;
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 update public.campaign_image_gallery set is_default=false where campaign_id=p_campaign and tipo=p_tipo and is_default;
 if p_id is null then delete from public.campaign_discovery_images where campaign_id=p_campaign and tipo=p_tipo; return; end if;
 update public.campaign_image_gallery set is_default=true where id=p_id and campaign_id=p_campaign and tipo=p_tipo returning image into img;
 if img is null then raise exception 'imagem_indisponivel' using errcode='P0002'; end if;
 insert into public.campaign_discovery_images(campaign_id,tipo,image) values(p_campaign,p_tipo,img)
  on conflict (campaign_id,tipo) do update set image=excluded.image,updated_at=now();
end $$;
revoke all on function public.codex_gallery_default(uuid,text,uuid) from public,anon;
grant execute on function public.codex_gallery_default(uuid,text,uuid) to authenticated;

-- Excluir a imagem padrão devolve o tipo à imagem original; o que já usa uma cópia própria continua igual.
create function public.codex_gallery_remove(p_campaign uuid,p_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare g public.campaign_image_gallery;
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 select * into g from public.campaign_image_gallery where id=p_id and campaign_id=p_campaign for update;
 if not found then raise exception 'imagem_indisponivel' using errcode='P0002'; end if;
 if g.is_default then perform public.codex_gallery_default(p_campaign,g.tipo,null); end if;
 delete from public.campaign_image_gallery where id=p_id;
end $$;
revoke all on function public.codex_gallery_remove(uuid,uuid) from public,anon;
grant execute on function public.codex_gallery_remove(uuid,uuid) to authenticated;

commit;

-- Reversão: supabase/rollback/0034_galerias_de_imagens_down.sql
