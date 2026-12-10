-- 0048 (PROPOSTA, não aplicada): transferência de moedas entre personagens da mesma campanha.
-- Aditiva: só cria duas funções; não altera tabelas nem dados. Requer 0014, 0022 e 0031.
-- Quem pode: o dono da ficha de origem (membro da campanha) ou o mestre (`private_ficha.travar`). O destino segue as regras da
-- transferência de itens (o gatilho `recusar_destino_inativo` recusa, ao jogador, NPC e personagem alheio inativo).

create function public.codex_coin_transfer(p_origem uuid, p_destino uuid, p_moeda text, p_quantidade integer, p_operacao uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  o public.character_sheets; t public.character_sheets; de jsonb; para jsonb; saldo bigint; recebido bigint; sigla text; nome_origem text; nome_destino text;
  vazia constant jsonb := '{"cp":0,"sp":0,"ep":0,"gp":0,"pp":0}';
begin
  if p_operacao is null or p_destino is null or p_origem = p_destino or p_quantidade is null or p_quantidade < 1 or p_quantidade > 1000000000
     or coalesce(p_moeda, '') not in ('cp','sp','ep','gp','pp') then raise exception 'operacao_invalida' using errcode = '23514'; end if;
  -- trava sempre na mesma ordem (evita impasse entre duas transferências cruzadas)
  perform 1 from public.character_sheets c where c.character_id in (p_origem, p_destino) order by c.character_id for update;
  o := private_ficha.travar(p_origem);
  if p_operacao::text = any (o.operacoes) then return private_ficha.resultado_item(o); end if;   -- resposta perdida: já foi feita
  select * into t from public.character_sheets c where c.character_id = p_destino and c.campaign_id = o.campaign_id;
  if not found then raise exception 'destino_invalido' using errcode = 'P0002'; end if;
  de := o.draft; para := t.draft;
  saldo := private_ficha.inteiro(de #> array['currency', p_moeda], 0, 0, 1000000000);
  if p_quantidade > saldo then raise exception 'moedas_insuficientes' using errcode = '23514'; end if;
  recebido := private_ficha.inteiro(para #> array['currency', p_moeda], 0, 0, 1000000000)::bigint + p_quantidade;
  if recebido > 1000000000 then raise exception 'destino_cheio' using errcode = '23514'; end if;
  de := jsonb_set(de, '{currency}', vazia || case when jsonb_typeof(de -> 'currency') = 'object' then de -> 'currency' else '{}'::jsonb end || jsonb_build_object(p_moeda, saldo - p_quantidade));
  para := jsonb_set(para, '{currency}', vazia || case when jsonb_typeof(para -> 'currency') = 'object' then para -> 'currency' else '{}'::jsonb end || jsonb_build_object(p_moeda, recebido));
  sigla := case p_moeda when 'cp' then 'PC' when 'sp' then 'PP' when 'ep' then 'PE' when 'gp' then 'PO' else 'PL' end;
  nome_origem := left(coalesce(nullif(btrim(o.draft ->> 'name'), ''), 'outro personagem'), 60);
  -- o nome do destinatário mostrado ao remetente é o PÚBLICO (a ficha dele é privada)
  select left(coalesce(nullif(btrim(n.title), ''), 'outro personagem'), 60) into nome_destino from public.notes n where n.id = p_destino;
  de := private_ficha.com_movimento(de, 'Enviou ' || p_quantidade || ' ' || sigla || ' para ' || coalesce(nome_destino, 'outro personagem'), null);
  para := private_ficha.com_movimento(para, 'Recebeu ' || p_quantidade || ' ' || sigla || ' de ' || nome_origem, null);
  perform private_ficha.gravar(p_destino, para, p_operacao, 'transferencia');
  o := private_ficha.gravar(p_origem, de, p_operacao, 'transferencia');
  return private_ficha.resultado_item(o);
end $$;

/* O aplicativo só habilita a janela quando esta função existe. */
create function public.codex_coin_transfer_capability() returns boolean language sql stable set search_path = '' as $$ select true $$;

revoke all on function public.codex_coin_transfer(uuid, uuid, text, integer, uuid), public.codex_coin_transfer_capability() from public, anon;
grant execute on function public.codex_coin_transfer(uuid, uuid, text, integer, uuid), public.codex_coin_transfer_capability() to authenticated;
