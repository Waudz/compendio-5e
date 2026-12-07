-- 0043 — NÃO APLICADA. Distribui tesouro de encontro e de recipientes vinculados em uma só transação.
-- Reutiliza a transferência de exemplares (0035), a retirada de moedas (0040) e a entrega de loot (0035/0041).
begin;

create function public.codex_encounter_distribution_capability() returns boolean
language sql stable security invoker set search_path='' as $$ select true $$;

create function public.codex_encounter_distribute(p_campaign uuid, p_encounter text, p_entries jsonb, p_version bigint, p_batch uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  enc public.campaign_encounters;
  recipiente public.codex_storages;
  e jsonb;
  item jsonb;
  encontro jsonb;
  historico jsonb;
  linha jsonb;
  pos text;
  caminho text[];
  lote_caminho text[];
  destino uuid;
  operacao uuid;
  quantidade int;
  moeda text;
  retirada uuid;
  recompensas jsonb;
begin
  if auth.uid() is null or not public.is_master(p_campaign) then
    raise exception 'sem_permissao' using errcode='42501';
  end if;
  if p_batch is null or p_version is null or coalesce(p_encounter,'')='' or jsonb_typeof(p_entries) is distinct from 'array' then
    raise exception 'operacao_invalida' using errcode='23514';
  end if;
  if jsonb_array_length(p_entries) not between 1 and 120 or (
    select count(distinct x->>'operation') from jsonb_array_elements(p_entries) x
  ) <> jsonb_array_length(p_entries) then
    raise exception 'operacao_invalida' using errcode='23514';
  end if;

  select * into enc from public.campaign_encounters where campaign_id=p_campaign for update;
  select (t.n-1)::text,t.e into pos,encontro
    from jsonb_array_elements(enc.state->'encontros') with ordinality t(e,n) where t.e->>'id'=p_encounter;
  if pos is null or jsonb_typeof(encontro->'atual') is distinct from 'object' then
    raise exception 'encontro_indisponivel' using errcode='P0002';
  end if;
  caminho:=array['encontros',pos,'atual','loot'];
  lote_caminho:=array['encontros',pos,'atual','distribuicoes'];
  historico:=coalesce(enc.state#>lote_caminho,'[]'::jsonb);
  if historico ? p_batch::text then return jsonb_build_object('encounterVersion',enc.version); end if;
  if enc.version is distinct from p_version then raise exception 'conflito_de_encontro'; end if;

  for e in select value from jsonb_array_elements(p_entries) loop
    destino:=(e->>'target')::uuid;
    operacao:=(e->>'operation')::uuid;
    quantidade:=(e->>'quantity')::int;
    if destino is null or operacao is null or quantidade is null or quantidade not between 1 and 9999 then
      raise exception 'operacao_invalida' using errcode='23514';
    end if;
    if not (e ? 'storage') then
      perform public.codex_loot_deliver(p_campaign,p_encounter,e->>'line',destino,quantidade,
        case when jsonb_typeof(e->'mask')='object' then e->'mask' end,operacao,enc.version);
    else
      select * into recipiente from public.codex_storages
        where id=(e->>'storage')::uuid and campaign_id=p_campaign and kind='deposito';
      if recipiente.id is null or not coalesce(encontro->'armazenamentos' ? recipiente.id::text,false) then
        raise exception 'deposito_indisponivel' using errcode='P0002';
      end if;
      moeda:=e->>'coin';
      if (e->>'item' is null) = (moeda is null) or (moeda is not null and moeda not in ('cp','sp','gp')) then
        raise exception 'operacao_invalida' using errcode='23514';
      end if;
      item:=null;
      if moeda is null then
        select x into item from jsonb_array_elements(recipiente.items) x where x->>'id'=e->>'item';
        if item is null then raise exception 'quantidade_insuficiente'; end if;
        perform public.codex_trade(p_campaign,recipiente.id,destino,e->>'item',quantidade,null,operacao);
      else
        retirada:=gen_random_uuid();
        -- A retirada reutiliza a trava do armazenamento. Remove-se o prêmio temporário da configuração
        -- original antes de registrar a mesma quantidade na linha atual e entregá-la ao destinatário.
        perform public.codex_storage_loot_collect(p_campaign,recipiente.id,null,moeda,quantidade,retirada,p_encounter,enc.version,moeda);
        select * into enc from public.campaign_encounters where campaign_id=p_campaign;
        recompensas:=enc.state#>array['encontros',pos,'recompensas'];
        select coalesce(jsonb_agg(r.value order by r.n),'[]'::jsonb) into recompensas
          from jsonb_array_elements(recompensas) with ordinality r(value,n) where r.value->>'id'<>retirada::text;
        enc.state:=jsonb_set(enc.state,array['encontros',pos,'recompensas'],recompensas,false);
        if not (encontro ? 'recompensas') then enc.state:=enc.state #- array['encontros',pos,'recompensas']; end if;
      end if;
      linha:=jsonb_strip_nulls(jsonb_build_object(
        'id','s:'||recipiente.id::text||'|'||operacao::text,'lootId',operacao::text,
        'origem',jsonb_build_object('tipo','recompensa','armazenamentoId',recipiente.id,'nome',recipiente.name),
        'nome',left(coalesce(nullif(btrim(e->>'name'),''),item->>'customName',item->>'itemId',moeda),80),
        'itemId',item->>'itemId','baseItemId',item->>'baseItemId','imageId',item->>'imageId','moeda',moeda,
        'quantidade',quantidade,'encontrado',true,'coletada',quantidade,
        'distribuida',case when moeda is null then quantidade else 0 end,
        'entregue',case when moeda is null then quantidade end
      ));
      enc.state:=jsonb_set(enc.state,caminho,coalesce(enc.state#>caminho,'[]'::jsonb)||jsonb_build_array(linha),true);
      update public.campaign_encounters set state=enc.state,version=version+1 where campaign_id=p_campaign;
      if moeda is not null then
        perform public.codex_loot_deliver(p_campaign,p_encounter,linha->>'id',destino,quantidade,null,operacao,enc.version+1);
      end if;
    end if;
    select * into enc from public.campaign_encounters where campaign_id=p_campaign;
  end loop;
  update public.campaign_encounters
    set state=jsonb_set(enc.state,lote_caminho,historico||to_jsonb(p_batch::text),true), version=version+1
    where campaign_id=p_campaign returning version into enc.version;
  return jsonb_build_object('encounterVersion',enc.version);
end $$;

revoke all on function public.codex_encounter_distribution_capability() from public,anon;
grant execute on function public.codex_encounter_distribution_capability() to authenticated;
revoke all on function public.codex_encounter_distribute(uuid,text,jsonb,bigint,uuid) from public,anon;
grant execute on function public.codex_encounter_distribute(uuid,text,jsonb,bigint,uuid) to authenticated;

commit;
