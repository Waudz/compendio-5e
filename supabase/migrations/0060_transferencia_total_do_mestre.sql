-- 0060: transferência total do mestre entre personagens, NPCs (com ou sem ficha) e recipientes persistentes. Aplicada em produção em 12/12/2026, versão 20261212045047; não reaplicar.
-- Requer a 0033, a 0041, a 0054 e a 0048. Aditiva: duas funções novas; nada existente é alterado.
-- `codex_transfer_all` move, numa única transação, vários exemplares (pela própria `codex_trade`, que preserva identificação, aparência, imagem,
-- propriedades do exemplar, nome próprio e quantidade, e desequipa e desfaz a sintonização do que sai) e, na mesma operação, moedas entre
-- QUALQUER dois guardadores (ficha, NPC ou recipiente). Só o mestre da campanha opera (`private_ficha.mestre`): jogador, estranho e anônimo
-- são recusados no banco, não só na interface; conhecer um recipiente não dá acesso ao conteúdo. A transferência entre aventureiros feita
-- pelo jogador (`transferir_item`, 0014) não muda. Qualquer recusa (estoque, saldo, destino cheio) desfaz tudo; repetir a operação não move de novo.
begin;

create function public.codex_transfer_all_capability() returns boolean language sql stable security invoker set search_path='' as $$ select true $$;
revoke all on function public.codex_transfer_all_capability() from public,anon;
grant execute on function public.codex_transfer_all_capability() to authenticated;

/* p_lines: [{item, quantity}] (item = id do exemplar no guardador de origem); p_coins: {cp,sp,ep,gp,pp} (ou nulo). */
create function public.codex_transfer_all(p_campaign uuid,p_from uuid,p_to uuid,p_lines jsonb,p_coins jsonb,p_operation uuid) returns void
language plpgsql security definer set search_path='' as $$
declare l jsonb; n int:=0; itens text[]:='{}'; de jsonb; para jsonb; k text; q bigint; tem bigint; atual bigint; nd jsonb:='{}'::jsonb; np jsonb:='{}'::jsonb; mexe boolean:=false;
begin
 perform private_ficha.mestre(p_campaign);
 if p_operation is null or p_from is null or p_to is null or p_from=p_to or jsonb_typeof(p_lines) is distinct from 'array' or jsonb_array_length(p_lines)>200
    or (p_coins is not null and jsonb_typeof(p_coins) is distinct from 'object')
    or (p_coins is not null and exists(select 1 from jsonb_each(p_coins) c where c.key not in ('cp','sp','ep','gp','pp') or jsonb_typeof(c.value)<>'number' or (c.value#>>'{}') !~ '^[0-9]{1,9}$'))
 then raise exception 'operacao_invalida' using errcode='23514'; end if;
 mexe:=p_coins is not null and exists(select 1 from jsonb_each(p_coins) c where (c.value#>>'{}')::bigint>0);
 if jsonb_array_length(p_lines)=0 and not mexe then raise exception 'operacao_invalida' using errcode='23514'; end if;
 insert into public.codex_trades(operation,campaign_id) values(p_operation,p_campaign) on conflict do nothing;
 if not found then return; end if;   -- resposta perdida: já foi feito por inteiro
 for l in select e from jsonb_array_elements(p_lines) e loop
  n:=n+1;
  if jsonb_typeof(l) is distinct from 'object' or coalesce(l->>'item','')='' or l->>'item'=any(itens) or jsonb_typeof(l->'quantity') is distinct from 'number' or (l->>'quantity') !~ '^[0-9]{1,7}$' then
   raise exception 'operacao_invalida' using errcode='23514'; end if;
  itens:=itens||(l->>'item');
  perform public.codex_trade(p_campaign,p_from,p_to,l->>'item',(l->>'quantity')::int,null,md5(p_operation::text||':'||n)::uuid);
 end loop;
 if mexe then
  -- travas sempre na mesma ordem; lidas de novo porque os itens acabaram de mudar
  if p_from<p_to then de:=private_ficha.guardador(p_campaign,p_from); para:=private_ficha.guardador(p_campaign,p_to);
  else para:=private_ficha.guardador(p_campaign,p_to); de:=private_ficha.guardador(p_campaign,p_from); end if;
  foreach k in array array['cp','sp','ep','gp','pp'] loop
   q:=coalesce((p_coins->>k)::bigint,0);
   tem:=case when jsonb_typeof(de->'coins'->k)='number' then trunc((de->'coins'->>k)::numeric)::bigint else 0 end;
   atual:=case when jsonb_typeof(para->'coins'->k)='number' then trunc((para->'coins'->>k)::numeric)::bigint else 0 end;
   if q>tem then raise exception 'moedas_insuficientes' using errcode='23514'; end if;
   if atual+q>999999999 then raise exception 'destino_cheio' using errcode='23514'; end if;
   nd:=nd||jsonb_build_object(k,tem-q); np:=np||jsonb_build_object(k,atual+q);
  end loop;
  perform private_ficha.guardar(p_from,de->>'tipo',de->'items',nd,md5(p_operation::text||':moedas-de')::uuid,'Entregou moedas',null);
  perform private_ficha.guardar(p_to,para->>'tipo',para->'items',np,md5(p_operation::text||':moedas-para')::uuid,'Recebeu moedas',null);
 end if;
end $$;
revoke all on function public.codex_transfer_all(uuid,uuid,uuid,jsonb,jsonb,uuid) from public,anon;
grant execute on function public.codex_transfer_all(uuid,uuid,uuid,jsonb,jsonb,uuid) to authenticated;

commit;
