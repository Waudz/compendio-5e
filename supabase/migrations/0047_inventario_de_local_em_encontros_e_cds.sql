-- 0047: vínculo do inventário de um local aos encontros e validação das CDs de obtenção no servidor. PROPOSTA, NÃO APLICADA.
-- Requer 0035, 0043 e 0044. Aditiva: só redefine duas funções (sem mudar assinatura) e cria uma de capacidade; nenhum dado é alterado.
--  1) codex_encounter_distribute passa a aceitar armazenamentos kind='inventario_local' (antes só 'deposito'): o inventário de um local pode ser vinculado a um encontro.
--  2) codex_loot_deliver recusa ('loot_nao_obtido') a entrega de tesouro com CD de uma criatura sem resultado registrado que alcance a CD.
begin;

create or replace function public.codex_encounter_location_inventory_capability() returns boolean
language sql stable security invoker set search_path='' as $$ select true $$;
revoke all on function public.codex_encounter_location_inventory_capability() from public,anon;
grant execute on function public.codex_encounter_location_inventory_capability() to authenticated;

create or replace function public.codex_loot_deliver(p_campaign uuid,p_encounter text,p_line text,p_target uuid,p_quantity int,p_mask jsonb,p_operation uuid,p_encounter_version bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare enc public.campaign_encounters; c public.campaign_codex; s public.character_sheets; v public.codex_npc_inventory;
 posicao int; indice int; linha jsonb; ficha boolean; feito boolean; total int; dado int; moeda text; saido jsonb; item_id text; novos jsonb:='[]'::jsonb; base_item jsonb; d jsonb; unidades int;
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 if p_operation is null or p_target is null or p_quantity is null or p_quantity not between 1 and 9999 then raise exception 'operacao_invalida' using errcode='23514'; end if;
 select * into enc from public.campaign_encounters e where e.campaign_id=p_campaign for update;
 if not found then raise exception 'encontro_indisponivel' using errcode='P0002'; end if;
 select t.n-1 into posicao from jsonb_array_elements(enc.state->'encontros') with ordinality t(e,n) where t.e->>'id'=p_encounter;
 if posicao is null then raise exception 'encontro_indisponivel' using errcode='P0002'; end if;
 select t.n-1,t.l into indice,linha from jsonb_array_elements(coalesce(enc.state->'encontros'->posicao->'atual'->'loot','[]'::jsonb)) with ordinality t(l,n) where t.l->>'id'=p_line;
 if linha is null then raise exception 'loot_indisponivel' using errcode='P0002'; end if;
 select * into s from public.character_sheets x where x.character_id=p_target and x.campaign_id=p_campaign for update;
 ficha:=found;
 if ficha then feito:=p_operation::text=any(s.operacoes);
 else v:=public.codex_npc_inventory_row(p_campaign,p_target); feito:=p_operation::text=any(v.operations); end if;
 if feito then return jsonb_build_object('encounterVersion',enc.version); end if;   -- resposta perdida ou página recarregada
 -- 0047 (depois da repetição segura): o tesouro com CD só sai se algum resultado registrado da criatura alcançou a CD (o cliente também confere; aqui o servidor garante).
 if linha->>'cd' is not null and linha#>>'{origem,tipo}'='criatura' and not exists(
   select 1 from jsonb_array_elements(coalesce(enc.state->'encontros'->posicao->'atual'->'criaturas','[]'::jsonb)) cr,
     jsonb_array_elements_text(coalesce(cr->'resultadosObtencao','[]'::jsonb)) res
   where cr->>'id'=linha#>>'{origem,criaturaId}' and res::numeric>=(linha->>'cd')::numeric) then
  raise exception 'loot_nao_obtido' using errcode='23514';
 end if;
 total:=(linha->>'quantidade')::int; dado:=coalesce((linha->>'distribuida')::int,0);
 if dado>=total then raise exception 'loot_ja_distribuido'; end if;
 if p_quantity>total-dado then raise exception 'quantidade_insuficiente'; end if;
 if enc.version is distinct from p_encounter_version then raise exception 'conflito_de_encontro'; end if;
 moeda:=linha->>'moeda';
 if linha->>'descobertaId' is not null then
  select * into c from public.campaign_codex where id=(linha->>'descobertaId')::uuid and campaign_id=p_campaign and category='discovery' and deleted_at is null;
  if c.id is null or c.object_definition_id is null then raise exception 'objeto_inexistente' using errcode='P0002'; end if;
  if p_quantity<>1 then raise exception 'quantidade_insuficiente'; end if;
  if exists(select 1 from private_ficha.objeto_onde(p_campaign,coalesce(c.object_instance,''),c.object_definition_id) h where h.holder<>p_target) then raise exception 'objeto_com_outro_dono'; end if;
  perform public.codex_object_give(p_campaign,c.id,p_target,p_mask,p_operation);
 elsif moeda is not null then
  if moeda not in ('cp','sp','gp') then raise exception 'moedas_invalidas'; end if;
  if ficha then
   d:=jsonb_set(s.draft,'{currency}',coalesce(s.draft->'currency','{}'::jsonb)||jsonb_build_object(moeda,coalesce((s.draft#>>array['currency',moeda])::int,0)+p_quantity));
   perform private_ficha.gravar(p_target,d,p_operation,'transferencia');
  else
   update public.codex_npc_inventory set coins=coins||jsonb_build_object(moeda,coalesce((coins->>moeda)::int,0)+p_quantity) where note_id=p_target;
   perform public.codex_npc_inventory_done(p_target,p_operation);
  end if;
 else
  -- o que foi coletado de um NPC continua sendo o mesmo item: aparência, base e nome próprio vêm junto
  select sl.item into saido from private_ficha.objetos_soltos sl where sl.campaign_id=p_campaign and sl.object_instance='premio:'||(linha->>'lootId');
  item_id:=coalesce(saido->>'itemId',linha->>'itemId','item-personalizado');
  if item_id !~ '^[a-z0-9]+([.-][a-z0-9]+)*$' or length(item_id)>200 then raise exception 'operacao_invalida' using errcode='23514'; end if;
  base_item:=jsonb_strip_nulls(jsonb_build_object('equipped',false,'origin','acquired','baseItemId',coalesce(p_mask->>'baseItemId',saido->>'baseItemId'),'imageId',case when coalesce(p_mask->>'imageId',saido->>'imageId') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' and exists(select 1 from public.campaign_image_gallery g where g.id=coalesce(p_mask->>'imageId',saido->>'imageId')::uuid and g.campaign_id=p_campaign and g.tipo='Item') then coalesce(p_mask->>'imageId',saido->>'imageId') end,
    'customName',coalesce(saido->>'customName',case when saido is null and linha->>'itemId' is null then left(linha->>'nome',120) end)));
  if p_mask->>'baseItemId' is not null and (p_mask->>'baseItemId') !~ '^[a-z0-9]+([.-][a-z0-9]+)*$' then raise exception 'operacao_invalida' using errcode='23514'; end if;
  if p_mask is not null and coalesce(p_mask->>'identificado','')<>'true' and item_id not like 'unid-%' and item_id<>'item-personalizado' then
   if p_quantity>20 then raise exception 'operacao_invalida' using errcode='23514'; end if;
   for unidades in 1..p_quantity loop
    novos:=novos||jsonb_build_array(base_item||jsonb_build_object('id',gen_random_uuid()::text,'itemId',private_ficha.mascarar(p_campaign,item_id,p_mask-'baseItemId'-'identificado'-'imageId'),'quantity',1));
   end loop;
  else
   novos:=jsonb_build_array(base_item||jsonb_build_object('id',gen_random_uuid()::text,'itemId',item_id,'quantity',p_quantity));
  end if;
  if ficha then
   d:=jsonb_set(s.draft,'{inventory}',private_ficha.lista(s.draft->'inventory')||novos);
   perform private_ficha.gravar(p_target,private_ficha.com_movimento(d,'Recebeu '||p_quantity||'× {item} do loot',novos->0->>'itemId'),p_operation,'transferencia');
  else
   update public.codex_npc_inventory set items=items||novos where note_id=p_target;
   perform public.codex_npc_inventory_done(p_target,p_operation);
  end if;
 end if;
 update public.campaign_encounters set state=jsonb_set(enc.state,array['encontros',posicao::text,'atual','loot',indice::text],
   linha||jsonb_build_object('encontrado',true,'coletada',greatest(coalesce((linha->>'coletada')::int,0),dado+p_quantity),'distribuida',dado+p_quantity,
     'entregue',coalesce((linha->>'entregue')::int,0)+p_quantity),false),version=enc.version+1 where campaign_id=p_campaign;
 return jsonb_build_object('encounterVersion',enc.version+1);
end $$;

create or replace function public.codex_encounter_distribute(p_campaign uuid, p_encounter text, p_entries jsonb, p_version bigint, p_batch uuid) returns jsonb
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
        where id=(e->>'storage')::uuid and campaign_id=p_campaign and kind in ('deposito','inventario_local');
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

commit;

-- Reversão: reaplicar as definições de codex_loot_deliver (0035) e codex_encounter_distribute (0043) e remover codex_encounter_location_inventory_capability().
