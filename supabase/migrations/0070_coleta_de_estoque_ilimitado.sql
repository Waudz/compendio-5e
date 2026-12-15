-- 0070 (APLICADA EM PRODUÇÃO em 15/12/2026, versão 20261215011347; não reaplicar): a 0064 redefiniu `codex_storage_loot_collect` sem a trava da 0063 para estoque ilimitado.
-- Sem a trava, coletar como tesouro uma mercadoria ilimitada tirava a pilha inteira do comércio (e ela deixava de ser ilimitada).
-- Restaura a recusa `ilimitado_exige_venda` nessa função. Não altera dados nem permissões. Requer 0064. Rollback: rollback/0070_coleta_de_estoque_ilimitado_down.sql.

-- Coleta mantém as denominações originais; os mesmos guards impedem moeda desabilitada.
create or replace function public.codex_storage_loot_collect(p_campaign uuid,p_storage uuid,p_item text,p_coin text,p_quantity int,p_operation uuid,p_encounter text,p_encounter_version bigint,p_name text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.codex_storages; enc public.campaign_encounters; posicao int; item jsonb; tem int; nome text; premio jsonb; lista jsonb; itens jsonb; moedas jsonb;
begin
 perform private_ficha.mestre(p_campaign);
 if p_operation is null or p_quantity is null or p_quantity not between 1 and 9999 or (p_item is null)=(p_coin is null) or coalesce(p_encounter,'')='' or (p_coin is not null and p_coin not in ('cp','sp','ep','gp','pp')) then raise exception 'operacao_invalida' using errcode='23514'; end if;
 select * into enc from public.campaign_encounters e where e.campaign_id=p_campaign for update;
 if not found then raise exception 'encontro_indisponivel' using errcode='P0002'; end if;
 select * into r from public.codex_storages where id=p_storage and campaign_id=p_campaign for update;
 if not found then raise exception 'deposito_indisponivel' using errcode='P0002'; end if;
 -- repetição (resposta perdida): a primeira execução gravou as duas coisas juntas; nada muda agora
 insert into public.codex_trades(operation,campaign_id) values(p_operation,p_campaign) on conflict do nothing;
 if not found then return jsonb_build_object('items',r.items,'coins',r.coins,'version',r.version,'encounterVersion',enc.version); end if;
 if enc.version is distinct from p_encounter_version then raise exception 'conflito_de_encontro'; end if;
 select t.n-1 into posicao from jsonb_array_elements(enc.state->'encontros') with ordinality t(e,n) where t.e->>'id'=p_encounter;
 if posicao is null then raise exception 'encontro_indisponivel' using errcode='P0002'; end if;
 itens:=r.items; moedas:=r.coins;
 if p_item is not null then
  -- 0070: estoque ilimitado só sai por venda ou entrega comercial (codex_trade), nunca como tesouro; a coleta apagava a mercadoria do estoque
  if p_item=any(r.unlimited) then raise exception 'ilimitado_exige_venda'; end if;
  select e into item from jsonb_array_elements(r.items) e where e->>'id'=p_item;
  tem:=coalesce((item->>'quantity')::int,0);
  if item is null or tem<p_quantity then raise exception 'quantidade_insuficiente'; end if;
  itens:=coalesce((select jsonb_agg(case when e->>'id'=p_item then e||jsonb_build_object('quantity',tem-p_quantity) else e end order by n)
    from jsonb_array_elements(r.items) with ordinality t(e,n) where not (e->>'id'=p_item and tem=p_quantity)),'[]'::jsonb);
 else
  if coalesce((r.coins->>p_coin)::int,0)<p_quantity then raise exception 'moedas_insuficientes'; end if;
  moedas:=r.coins||jsonb_build_object(p_coin,(r.coins->>p_coin)::int-p_quantity);
 end if;
 update public.codex_storages set items=itens,coins=moedas,
   prices=coalesce((select jsonb_object_agg(p.key,p.value) from jsonb_each(r.prices) p where exists(select 1 from jsonb_array_elements(itens) i where i->>'id'=p.key)),'{}'::jsonb),
   version=r.version+1,updated_at=now() where id=p_storage;
 -- 0052: o item criado pelo jogador é guardado inteiro, para a entrega não perder o que só ele tem
 if item ? 'proprio' or item ? 'sintonia' or item ? 'raridade' or item ? 'efeitos' or item ? 'customName' or item->>'description' like E'\u2063%' then insert into private_ficha.objetos_soltos(campaign_id,object_instance,item) values(p_campaign,'premio:'||p_operation::text,item) on conflict do nothing; end if;
 nome:=left(btrim(coalesce(nullif(item->>'customName',''),nullif(btrim(coalesce(p_name,'')),''),item->>'itemId',p_coin)),80);
 premio:=jsonb_strip_nulls(jsonb_build_object('id',p_operation::text,'nome',nome,'quantidade',p_quantity,'itemId',item->>'itemId','moeda',p_coin,'descricao',left('Coletado de '||r.name,300)));
 lista:=coalesce(enc.state->'encontros'->posicao->'recompensas','[]'::jsonb)||jsonb_build_array(premio);
 update public.campaign_encounters set state=jsonb_set(enc.state,array['encontros',posicao::text,'recompensas'],lista,true),version=enc.version+1 where campaign_id=p_campaign;
 return jsonb_build_object('items',itens,'coins',moedas,'version',r.version+1,'encounterVersion',enc.version+1);
end $$;
