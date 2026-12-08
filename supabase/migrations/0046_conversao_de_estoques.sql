-- 0046: prepara a conversão explícita por campanha. Aplicar o SQL não move os estoques.
begin;

alter table private_ficha.comercios add column origem_preservada uuid references public.codex_storages(id) on delete set null;

create or replace function private_ficha.origens_comerciais(p_campaign uuid,p_comercio uuid)
returns table (id uuid, nome text, itens jsonb)
language sql stable security invoker set search_path='' as $$
  with vinculos as (
    select c.id,c.category,n.title
    from private_ficha.comercio_vinculos v
    join public.campaign_codex c on c.id=v.registro
    join public.notes n on n.id=c.id
    where v.comercio=p_comercio and c.campaign_id=p_campaign and c.deleted_at is null
  )
  select v.id,v.title,coalesce(s.draft->'inventory',i.items,'[]'::jsonb)
  from vinculos v
  left join public.character_sheets s on s.character_id=v.id and s.campaign_id=p_campaign
  left join public.codex_npc_inventory i on i.note_id=v.id
  where v.category='npc'
  union all
  select d.id,d.name,d.items from public.codex_storages d
  where d.campaign_id=p_campaign and d.kind in ('deposito','inventario_local')
    and (exists (select 1 from vinculos v where v.id in (d.location_id,d.note_id))
      or exists (select 1 from private_ficha.comercios c where id=p_comercio and c.origem_preservada=d.id))
$$;

create function public.codex_converter_estoques(p_campaign uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  d public.codex_storages; local_ uuid; npc_ uuid; origem uuid; titular jsonb;
  novos_itens jsonb; novas_moedas jsonb; retidos int:=0; convertidos int:=0;
  total_itens int:=0; movidos int:=0; nome_local text;
begin
  perform private_ficha.mestre(p_campaign);
  -- Uma única conversão por vez na campanha. Reexecutar não encontra os estoques já convertidos.
  perform 1 from public.campaigns where id=p_campaign for update;
  for d in select * from public.codex_storages where campaign_id=p_campaign and kind='estoque' order by id for update loop
    origem:=null;
    select c.id into local_ from public.campaign_codex c
      where c.id=d.location_id and c.campaign_id=p_campaign and c.category='location' and c.deleted_at is null;
    select c.id into npc_ from public.campaign_codex c
      where c.id=d.note_id and c.campaign_id=p_campaign and c.category='npc' and c.deleted_at is null;

    -- Um local inelegível não recebe itens automaticamente. A campanha conserva o recipiente original nesse caso.
    select n.title into nome_local from public.notes n where n.id=local_ and n.meta->'codex'->>'type' in
      ('Taverna','Bar','Hospedaria','Loja','Oficina','Castelo','Fortaleza','Torre','Templo','Residência',
       'Biblioteca','Porto','Fazenda','Mina','Estabelecimento','Construção','Outro');
    if nome_local is not null then
      select s.id into origem from public.codex_storages s where s.campaign_id=p_campaign and s.location_id=local_ and s.kind='inventario_local';
      if origem is null then
        insert into public.codex_storages(campaign_id,name,kind,location_id)
          values (p_campaign,left(nome_local,80),'inventario_local',local_)
          on conflict(campaign_id,location_id) where kind='inventario_local' do nothing;
        select s.id into origem from public.codex_storages s where s.campaign_id=p_campaign and s.location_id=local_ and s.kind='inventario_local';
      end if;
    elsif d.location_id is null then
      origem:=npc_;
    end if;

    if origem is not null then
      titular:=private_ficha.guardador(p_campaign,origem);
      novos_itens:=(titular->'items')||d.items;
      novas_moedas:=public.codex_npc_coins(titular->'coins',d.coins);
      -- O inventário existente e os IDs de exemplares têm prioridade. Se a fusão não couber, o estoque vira recipiente.
      begin
        perform public.codex_npc_inventory_check(novos_itens,novas_moedas);
        perform private_ficha.guardar(origem,titular->>'tipo',novos_itens,novas_moedas,gen_random_uuid(),null,null);
      exception when raise_exception then
        if sqlerrm not in ('inventario_invalido','moedas_invalidas') then raise; end if;
        origem:=null;
      end;
    end if;
    if origem is null then
      update public.codex_storages set kind='deposito', prices='{}'::jsonb, version=version+1, updated_at=now() where id=d.id;
      origem:=d.id;
      retidos:=retidos+1;
    else
      delete from public.codex_storages where id=d.id;
      movidos:=movidos+jsonb_array_length(d.items);
    end if;

    insert into private_ficha.comercios(id,campaign_id,nome,financeiro,origem_preservada)
      values(d.id,p_campaign,d.name,origem,case when origem=d.id then d.id end);
    insert into private_ficha.comercio_vinculos(comercio,registro)
      select d.id,registro from unnest(array[local_,npc_]) registro where registro is not null;
    insert into private_ficha.comercio_ofertas(comercio,origem,exemplar,valor,moeda)
      select d.id,origem,i->>'id',(d.prices->(i->>'id')->>'v')::int,d.prices->(i->>'id')->>'u'
      from jsonb_array_elements(d.items) i;
    total_itens:=total_itens+jsonb_array_length(d.items);
    convertidos:=convertidos+1;
  end loop;
  return jsonb_build_object('comercios',convertidos,'exemplares',total_itens,'exemplaresMovidos',movidos,'recipientesPreservados',retidos);
end $$;
revoke all on function public.codex_converter_estoques(uuid) from public,anon;
grant execute on function public.codex_converter_estoques(uuid) to authenticated;
commit;
