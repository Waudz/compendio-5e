-- Ajustes de moeda ficam sempre no histórico (0075 juntava toques em 3 s e apagava a linha quando o saldo voltava ao inicial).
-- Troca só o texto de private_ficha.registrar_movimentacoes: a junção de ajustes seguidos passa a valer apenas para itens.
-- Sem mudança de tabelas nem de dados. Rollback: rollback/0102_moedas_sempre_no_historico_down.sql
create or replace function private_ficha.registrar_movimentacoes(
  p_campaign uuid, p_alvo_tipo text, p_alvo uuid, p_nome text,
  p_itens_antes jsonb, p_itens_depois jsonb, p_moedas_antes jsonb, p_moedas_depois jsonb, p_texto text
) returns void language plpgsql security definer set search_path='' as $$
declare
  declarada text := nullif(current_setting('compendio.origem', true), '');
  texto_op text := nullif(current_setting('compendio.texto', true), '');
  v_origem text; v_texto text; m record; ultimo public.codex_movimentacoes; quem uuid := (select auth.uid());
begin
  v_texto := coalesce(p_texto, texto_op, '');
  v_origem := private_ficha.origem_do_movimento(coalesce(p_texto, ''));
  if declarada is not null and v_origem not in ('consumo') then
    -- numa venda, quem recebe o dinheiro e entrega a mercadoria está vendendo
    v_origem := case when declarada='compra' and p_alvo_tipo<>'ficha' then 'venda' else declarada end;
  end if;
  -- guarda a origem desta operação para os outros lados da mesma transação (ex.: o recipiente que pagou ou recebeu)
  if p_texto is not null and declarada is null then
    perform set_config('compendio.origem_inferida', v_origem, true);
    perform set_config('compendio.texto_inferido', left(p_texto,160), true);
    -- o outro lado pode ter sido salvo antes (ex.: o estoque que entregou): corrige a origem dele
    if v_origem <> 'ajuste' then
      update public.codex_movimentacoes x set origem = case when v_origem='compra' then 'venda' else v_origem end, texto = case when x.texto='' then left(p_texto,160) else x.texto end
       where x.transacao = txid_current() and x.origem = 'ajuste' and x.alvo_tipo <> 'ficha';
    end if;
  elsif p_texto is null and declarada is null and nullif(current_setting('compendio.origem_inferida', true), '') is not null then
    v_origem := current_setting('compendio.origem_inferida', true);
    if v_origem='compra' and p_alvo_tipo<>'ficha' then v_origem := 'venda'; end if;
    v_texto := coalesce(nullif(v_texto, ''), current_setting('compendio.texto_inferido', true), '');
  end if;
  for m in
    with a as (
      select k as chave, 'moeda' as tipo, null::jsonb as item, (case when jsonb_typeof(p_moedas_antes->k)='number' then (p_moedas_antes->>k)::numeric else 0 end) as q
        from unnest(array['cp','sp','ep','gp','pp']) k
      union all
      select e->>'id', 'item', e, case when jsonb_typeof(e->'quantity')='number' then (e->>'quantity')::numeric else 1 end
        from jsonb_array_elements(case when jsonb_typeof(p_itens_antes)='array' then p_itens_antes else '[]'::jsonb end) e where e ? 'id'
    ), d as (
      select k as chave, 'moeda' as tipo, null::jsonb as item, (case when jsonb_typeof(p_moedas_depois->k)='number' then (p_moedas_depois->>k)::numeric else 0 end) as q
        from unnest(array['cp','sp','ep','gp','pp']) k
      union all
      select e->>'id', 'item', e, case when jsonb_typeof(e->'quantity')='number' then (e->>'quantity')::numeric else 1 end
        from jsonb_array_elements(case when jsonb_typeof(p_itens_depois)='array' then p_itens_depois else '[]'::jsonb end) e where e ? 'id'
    )
    select coalesce(d.chave, a.chave) as chave, coalesce(d.tipo, a.tipo) as tipo, coalesce(d.item, a.item) as item,
           least(coalesce(a.q, 0), 2000000000)::int as antes, least(coalesce(d.q, 0), 2000000000)::int as depois
      from a full join d on a.chave = d.chave and a.tipo = d.tipo
     where coalesce(a.q, 0) <> coalesce(d.q, 0)
     limit 200
  loop
    ultimo := null;
    if v_origem = 'ajuste' and m.tipo = 'item' then
      select * into ultimo from public.codex_movimentacoes x
       where x.alvo_id = p_alvo and x.tipo = m.tipo and x.chave = m.chave and x.origem = 'ajuste'
         and x.ator is not distinct from quem and x.atualizado_em > now() - interval '3 seconds'
       order by x.id desc limit 1;
    end if;
    if ultimo.id is not null then
      if ultimo.antes = m.depois then
        delete from public.codex_movimentacoes where id = ultimo.id;   -- voltou ao valor de antes: nada aconteceu
      else
        update public.codex_movimentacoes set delta = m.depois - ultimo.antes, depois = m.depois, atualizado_em = now(),
          item = coalesce(m.item - 'quantity', item) where id = ultimo.id;
      end if;
    else
      insert into public.codex_movimentacoes (campaign_id, alvo_tipo, alvo_id, alvo_nome, ator, origem, texto, tipo, chave, item, delta, antes, depois)
      values (p_campaign, p_alvo_tipo, p_alvo, left(coalesce(p_nome, ''), 120), quem, v_origem, left(v_texto, 160), m.tipo, left(m.chave, 120),
              case when m.item is null then null else m.item - 'quantity' - 'gasto' end, m.depois - m.antes, m.antes, m.depois);
    end if;
  end loop;
exception when others then
  -- o histórico nunca impede a operação: se algo der errado aqui, a ficha é salva do mesmo jeito
  raise warning 'codex_movimentacoes: %', sqlerrm;
end $$;
revoke all on function private_ficha.registrar_movimentacoes(uuid,text,uuid,text,jsonb,jsonb,jsonb,jsonb,text) from public, anon, authenticated;
