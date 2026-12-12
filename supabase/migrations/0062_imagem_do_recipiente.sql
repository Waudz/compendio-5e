-- 0062: imagem própria do recipiente persistente. Aplicada em produção em 12/12/2026, versão 20261212051519; não reaplicar. Requer a 0033.
-- Hoje o cartão do recipiente mostra o retrato do NPC vinculado. Aqui cada armazenamento ganha a sua imagem (coluna `image`, mesmo formato das
-- galerias: data URL webp/png/jpeg de até 400 mil caracteres), independente do NPC ou do local; sem imagem o app mostra o ícone de baú.
-- `codex_storage_image` só o mestre chama e não mexe na versão do conteúdo (editar a imagem não conflita com quem edita os itens).
-- Aditiva: uma coluna anulável e duas funções novas.
begin;

alter table public.codex_storages add column image text
 check (image is null or (length(image) <= 400000 and image ~ '^data:image/(webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$'));

create function public.codex_storage_image_capability() returns boolean language sql stable security invoker set search_path='' as $$ select true $$;
revoke all on function public.codex_storage_image_capability() from public,anon;
grant execute on function public.codex_storage_image_capability() to authenticated;

create function public.codex_storage_image(p_campaign uuid,p_storage uuid,p_image text) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform private_ficha.mestre(p_campaign);
 update public.codex_storages set image=nullif(p_image,''),updated_at=now() where id=p_storage and campaign_id=p_campaign;
 if not found then raise exception 'armazenamento_inexistente' using errcode='P0002'; end if;
end $$;
revoke all on function public.codex_storage_image(uuid,uuid,text) from public,anon;
grant execute on function public.codex_storage_image(uuid,uuid,text) to authenticated;

commit;
