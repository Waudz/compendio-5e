-- Proposta, não aplicada. Preserva as moedas que não participam do pagamento.
create or replace function private_ficha.pagar_na_campanha(p_campaign uuid,p_coins jsonb,p_valor bigint,p_moeda text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  ativas text[];
  taxas constant jsonb := '{"cp":1,"sp":10,"ep":50,"gp":100,"pp":1000}';
  ordem constant text[] := array['pp','gp','ep','sp','cp'];
  saldo bigint;
  falta bigint;
  troco bigint := -1;
  unidade bigint;
  usadas bigint;
  k text;
  saida jsonb := p_coins;
begin
  select enabled_coins into ativas from public.campaigns where id=p_campaign;
  if (p_moeda=any(ativas)) is not true then raise exception 'moeda_desabilitada'; end if;
  if p_valor is null or p_valor < 0 then raise exception 'operacao_invalida'; end if;
  if p_valor = 0 then return saida; end if;

  saldo := coalesce((saida->>p_moeda)::bigint,0);
  if saldo >= p_valor then
    return jsonb_set(saida,array[p_moeda],to_jsonb(saldo-p_valor));
  end if;

  -- As denominações de 2014 são múltiplas umas das outras. Descendo por valor,
  -- o saldo restante depois da retirada exata só pode exigir uma moeda maior.
  falta := p_valor*(taxas->>p_moeda)::bigint;
  foreach k in array ordem loop
    if not (k=any(ativas)) then continue; end if;
    unidade := (taxas->>k)::bigint;
    saldo := coalesce((saida->>k)::bigint,0);
    usadas := least(saldo,falta/unidade);
    if usadas = 0 then continue; end if;
    saida := jsonb_set(saida,array[k],to_jsonb(saldo-usadas));
    falta := falta-usadas*unidade;
    if falta = 0 then return saida; end if;
  end loop;

  -- Use a menor moeda capaz de cobrir a diferença. Preserve as outras moedas.
  for i in reverse 5..1 loop
    k := ordem[i];
    if not (k=any(ativas)) then continue; end if;
    saldo := coalesce((saida->>k)::bigint,0);
    if saldo = 0 then continue; end if;
    unidade := (taxas->>k)::bigint;
    saida := jsonb_set(saida,array[k],to_jsonb(saldo-1));
    troco := unidade-falta;
    exit;
  end loop;
  if troco < 0 then raise exception 'moedas_insuficientes'; end if;

  foreach k in array ordem loop
    if troco = 0 then return saida; end if;
    if not (k=any(ativas)) then continue; end if;
    unidade := (taxas->>k)::bigint;
    if troco < unidade then continue; end if;
    saldo := coalesce((saida->>k)::bigint,0);
    saida := jsonb_set(saida,array[k],to_jsonb(saldo+troco/unidade));
    troco := troco%unidade;
  end loop;
  if troco <> 0 then raise exception 'troco_indisponivel'; end if;
  return saida;
end $$;
