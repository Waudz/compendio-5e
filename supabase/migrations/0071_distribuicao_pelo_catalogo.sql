-- 0071 (APLICADA EM PRODUÇÃO em 15/12/2026, versão 20261215020228; não reaplicar): "Distribuir itens" pela página Itens. O mestre escolhe itens do catálogo e moedas e entrega a vários personagens numa
-- única confirmação: tudo entra numa só transação, e qualquer recusa (destino inválido, item inexistente, carteira cheia) desfaz tudo.
-- Os itens passam pela própria `codex_grant_item` (mesmas regras: não identificado por máscara, até 20 unidades ocultas por entrega,
-- imagem da galeria, propriedades do exemplar). As moedas são CRIADAS na ficha (não saem de nenhum outro inventário nem de comércio).
-- Só o mestre da campanha opera; repetir a mesma operação (resposta perdida) não entrega de novo.
-- Aditiva: duas funções novas; nada existente é alterado. Requer 0054 e 0061. Rollback: rollback/0071_distribuicao_pelo_catalogo_down.sql.

create or replace function public.codex_grant_batch_capability() returns boolean language sql stable security invoker set search_path='' as $$ select true $$;
revoke all on function public.codex_grant_batch_capability() from public,anon;
grant execute on function public.codex_grant_batch_capability() to authenticated;

/* p_items: [{character, definition, quantity, mask}]; p_coins: [{character, coins:{cp,sp,ep,gp,pp}}]. */
create or replace function public.codex_grant_batch(p_campaign uuid,p_items jsonb,p_coins jsonb,p_operation uuid) returns void
language plpgsql security definer set search_path='' as $$
declare e jsonb; n int:=0; ficha jsonb; k text; q bigint; atual bigint; novas jsonb; vistos uuid[]:='{}'; alvo uuid; mexe boolean;
begin
 perform private_ficha.mestre(p_campaign);
 if p_operation is null or jsonb_typeof(coalesce(p_items,'[]'::jsonb)) is distinct from 'array' or jsonb_typeof(coalesce(p_coins,'[]'::jsonb)) is distinct from 'array'
    or jsonb_array_length(coalesce(p_items,'[]'::jsonb))>200 or jsonb_array_length(coalesce(p_coins,'[]'::jsonb))>50
    or jsonb_array_length(coalesce(p_items,'[]'::jsonb))+jsonb_array_length(coalesce(p_coins,'[]'::jsonb))=0 then
  raise exception 'operacao_invalida' using errcode='23514'; end if;
 insert into public.codex_trades(operation,campaign_id) values(p_operation,p_campaign) on conflict do nothing;
 if not found then return; end if;   -- resposta perdida: já foi feito por inteiro
 for e in select x from jsonb_array_elements(coalesce(p_items,'[]'::jsonb)) x loop
  n:=n+1;
  if jsonb_typeof(e) is distinct from 'object' or coalesce(e->>'character','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     or jsonb_typeof(e->'quantity') is distinct from 'number' or (e->>'quantity') !~ '^[0-9]{1,4}$'
     or (e->'mask' is not null and jsonb_typeof(e->'mask') not in ('object','null')) then
   raise exception 'operacao_invalida' using errcode='23514'; end if;
  perform public.codex_grant_item(p_campaign,(e->>'character')::uuid,e->>'definition',(e->>'quantity')::int,
    case when jsonb_typeof(e->'mask')='object' then e->'mask' end,md5(p_operation::text||':item:'||n)::uuid);
 end loop;
 n:=0;
 for e in select x from jsonb_array_elements(coalesce(p_coins,'[]'::jsonb)) x loop
  n:=n+1;
  if jsonb_typeof(e) is distinct from 'object' or coalesce(e->>'character','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     or jsonb_typeof(e->'coins') is distinct from 'object'
     or exists(select 1 from jsonb_each(e->'coins') c where c.key not in ('cp','sp','ep','gp','pp') or jsonb_typeof(c.value)<>'number' or (c.value#>>'{}') !~ '^[0-9]{1,9}$') then
   raise exception 'operacao_invalida' using errcode='23514'; end if;
  alvo:=(e->>'character')::uuid;
  if alvo=any(vistos) then raise exception 'operacao_invalida' using errcode='23514'; end if;
  vistos:=vistos||alvo;
  mexe:=exists(select 1 from jsonb_each(e->'coins') c where (c.value#>>'{}')::bigint>0);
  continue when not mexe;
  -- moedas só para fichas de personagem da campanha
  if not exists(select 1 from public.character_sheets s where s.character_id=alvo and s.campaign_id=p_campaign) then raise exception 'destino_invalido' using errcode='P0002'; end if;
  ficha:=private_ficha.guardador(p_campaign,alvo);
  novas:='{}'::jsonb;
  foreach k in array array['cp','sp','ep','gp','pp'] loop
   q:=coalesce((e->'coins'->>k)::bigint,0);
   atual:=case when jsonb_typeof(ficha->'coins'->k)='number' then trunc((ficha->'coins'->>k)::numeric)::bigint else 0 end;
   if atual+q>999999999 then raise exception 'destino_cheio' using errcode='23514'; end if;
   novas:=novas||jsonb_build_object(k,atual+q);
  end loop;
  perform private_ficha.guardar(alvo,'ficha',ficha->'items',novas,md5(p_operation::text||':moedas:'||n)::uuid,'Recebeu moedas do mestre',null);
 end loop;
end $$;
revoke all on function public.codex_grant_batch(uuid,jsonb,jsonb,uuid) from public,anon;
grant execute on function public.codex_grant_batch(uuid,jsonb,jsonb,uuid) to authenticated;
