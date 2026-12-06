-- 0041: movimentação em lote (venda, compra, transferência, distribuição de loot e coleta de recipientes). PROPOSTA, NÃO APLICADA.
-- Requer a 0033, a 0035 e a 0040. Aditiva: quatro funções novas que repetem, dentro de UMA transação, as operações já existentes
-- (`codex_trade`, `codex_loot_deliver`, `codex_storage_loot_collect`). Qualquer recusa (saldo, estoque, versão do encontro) desfaz o lote inteiro.
-- Nada existente é alterado: as regras de exemplar, aparência, imagem e liberação de documentos continuam as das funções chamadas.
begin;

create function public.codex_movement_capability() returns boolean language sql stable security invoker set search_path='' as $$ select true $$;
revoke all on function public.codex_movement_capability() from public,anon;
grant execute on function public.codex_movement_capability() to authenticated;

/* Venda, compra ou transferência de vários itens entre dois guardadores. p_lines: [{item, quantity, price:{v,u}|null}].
   p_pay=false: só os itens mudam de mãos (preços ignorados). p_pay=true: quem recebe paga o preço unitário negociado de cada linha.
   Cada linha usa uma operação derivada de p_operation, então repetir o pedido inteiro não move nada de novo. */
create function public.codex_trade_batch(p_campaign uuid,p_from uuid,p_to uuid,p_lines jsonb,p_pay boolean,p_operation uuid) returns void
language plpgsql security definer set search_path='' as $$
declare l jsonb; n int:=0; itens text[]:='{}';
begin
 perform private_ficha.mestre(p_campaign);
 if p_operation is null or p_from is null or p_to is null or p_from=p_to or p_pay is null or jsonb_typeof(p_lines) is distinct from 'array'
    or jsonb_array_length(p_lines) not between 1 and 60 then raise exception 'operacao_invalida' using errcode='23514'; end if;
 insert into public.codex_trades(operation,campaign_id) values(p_operation,p_campaign) on conflict do nothing;
 if not found then return; end if;   -- resposta perdida: o lote já foi feito por inteiro
 for l in select e from jsonb_array_elements(p_lines) e loop
  n:=n+1;
  if jsonb_typeof(l) is distinct from 'object' or coalesce(l->>'item','')='' or l->>'item'=any(itens) or jsonb_typeof(l->'quantity') is distinct from 'number' or (l->>'quantity') !~ '^[0-9]{1,4}$' then
   raise exception 'operacao_invalida' using errcode='23514'; end if;
  itens:=itens||(l->>'item');
  perform public.codex_trade(p_campaign,p_from,p_to,l->>'item',(l->>'quantity')::int,
    case when p_pay and jsonb_typeof(l->'price')='object' then l->'price' else null end,
    md5(p_operation::text||':'||n)::uuid);
 end loop;
end $$;
revoke all on function public.codex_trade_batch(uuid,uuid,uuid,jsonb,boolean,uuid) from public,anon;
grant execute on function public.codex_trade_batch(uuid,uuid,uuid,jsonb,boolean,uuid) to authenticated;

/* Distribuição de loot: várias entregas (linha, destinatário, quantidade, máscara) numa só transação. p_entries:
   [{line, target, quantity, mask, operation}]. A versão do encontro avança a cada entrega e é encadeada aqui. */
create function public.codex_loot_deliver_batch(p_campaign uuid,p_encounter text,p_entries jsonb,p_encounter_version bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare e jsonb; v bigint:=p_encounter_version; r jsonb; novo bigint;
begin
 perform private_ficha.mestre(p_campaign);
 if jsonb_typeof(p_entries) is distinct from 'array' or jsonb_array_length(p_entries) not between 1 and 120 then raise exception 'operacao_invalida' using errcode='23514'; end if;
 for e in select x from jsonb_array_elements(p_entries) x loop
  if jsonb_typeof(e) is distinct from 'object' or coalesce(e->>'line','')='' or coalesce(e->>'target','')='' or coalesce(e->>'operation','')='' then raise exception 'operacao_invalida' using errcode='23514'; end if;
  r:=public.codex_loot_deliver(p_campaign,p_encounter,e->>'line',(e->>'target')::uuid,(e->>'quantity')::int,
    case when jsonb_typeof(e->'mask')='object' then e->'mask' else null end,(e->>'operation')::uuid,v);
  novo:=(r->>'encounterVersion')::bigint;
  if novo=v+1 then v:=novo; end if;   -- entrega repetida devolve a versão atual e não avança a cadeia
 end loop;
 return jsonb_build_object('encounterVersion',(select version from public.campaign_encounters where campaign_id=p_campaign));
end $$;
revoke all on function public.codex_loot_deliver_batch(uuid,text,jsonb,bigint) from public,anon;
grant execute on function public.codex_loot_deliver_batch(uuid,text,jsonb,bigint) to authenticated;

/* Coleta de um recipiente do Compêndio para a recompensa do encontro, vários itens de uma vez. p_entries: [{item|coin, quantity, operation, name}]. */
create function public.codex_storage_loot_collect_batch(p_campaign uuid,p_storage uuid,p_entries jsonb,p_encounter text,p_encounter_version bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare e jsonb; v bigint:=p_encounter_version; r jsonb; novo bigint;
begin
 perform private_ficha.mestre(p_campaign);
 if jsonb_typeof(p_entries) is distinct from 'array' or jsonb_array_length(p_entries) not between 1 and 120 then raise exception 'operacao_invalida' using errcode='23514'; end if;
 for e in select x from jsonb_array_elements(p_entries) x loop
  if jsonb_typeof(e) is distinct from 'object' or coalesce(e->>'operation','')='' then raise exception 'operacao_invalida' using errcode='23514'; end if;
  r:=public.codex_storage_loot_collect(p_campaign,p_storage,e->>'item',e->>'coin',(e->>'quantity')::int,(e->>'operation')::uuid,p_encounter,v,e->>'name');
  novo:=(r->>'encounterVersion')::bigint;
  if novo=v+1 then v:=novo; end if;
 end loop;
 return r;
end $$;
revoke all on function public.codex_storage_loot_collect_batch(uuid,uuid,jsonb,text,bigint) from public,anon;
grant execute on function public.codex_storage_loot_collect_batch(uuid,uuid,jsonb,text,bigint) to authenticated;

commit;

-- Reversão: supabase/rollback/0041_movimentacao_em_lote_down.sql
