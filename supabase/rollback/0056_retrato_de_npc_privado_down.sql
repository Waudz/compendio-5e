-- Desfaz a 0056: o bucket `campaign-assets` volta a ser legível por qualquer membro. Nenhum arquivo ou ficha é alterado.
begin;
alter policy campaign_assets_select on storage.objects
  using (bucket_id = 'campaign-assets' and case
    when name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then public.is_member(((storage.foldername(name))[1])::uuid) else false end);
drop function public.retrato_de_npc(text);
drop trigger retrato_de_npc_da_ficha on public.character_sheets;
drop trigger retrato_de_npc_da_nota on public.notes;
drop function private.retrato_de_npc_da_ficha();
drop function private.retrato_de_npc_da_nota();
drop function private.guardar_retrato_de_npc(uuid);
drop table private.retratos_de_npc;
commit;
