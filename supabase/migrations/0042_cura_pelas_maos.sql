-- Cura pelas Mãos (paladino, regras 2014): gasta a reserva do paladino e cura o destinatário na MESMA transação.
-- Aditiva: cria só uma função; não altera nem apaga dados.
-- Permissão: quem age precisa controlar a ficha do paladino (private_ficha.travar). No destinatário (mesma campanha) mudam apenas os
-- PV atuais e o histórico; a ficha dele não fica acessível nem editável para quem curou.
create or replace function public.curar_com_maos(p_character_id uuid, p_alvo uuid, p_pontos integer, p_modo text, p_operacao uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o public.character_sheets; t public.character_sheets; de jsonb; para jsonb; pv integer; novo_pv integer; maximo integer;
        nivel integer; gasto integer; nome_alvo text; nome_origem text; proprio boolean; texto text;
begin
  if p_operacao is null or p_alvo is null or p_pontos is null or p_modo is null or p_modo not in ('curar', 'neutralizar')
     or p_pontos < 1 or p_pontos > 100 or (p_modo = 'neutralizar' and p_pontos <> 5) then
    raise exception 'operacao_invalida' using errcode = '23514';
  end if;
  proprio := p_alvo = p_character_id;
  perform 1 from public.character_sheets c where c.character_id in (p_character_id, p_alvo) order by c.character_id for update;
  o := private_ficha.travar(p_character_id);
  if p_operacao::text = any (o.operacoes) then return private_ficha.resultado_item(o); end if;
  de := o.draft;

  -- nível de paladino: classe única usa o nível total; em multiclasse conta os níveis ganhos como paladino
  if jsonb_typeof(de -> 'classesPorNivel') = 'array' and de -> 'classesPorNivel' ->> 0 = de ->> 'classId' then
    select count(*) into nivel from generate_series(0, private_ficha.inteiro(de -> 'level', 0, 0, 20) - 1) i
     where coalesce(de -> 'classesPorNivel' ->> i, de ->> 'classId') = 'paladin';
  else
    nivel := case when de ->> 'classId' = 'paladin' then private_ficha.inteiro(de -> 'level', 0, 0, 20) else 0 end;
  end if;
  gasto := private_ficha.inteiro(de #> '{spentResources,lay-on-hands}', 0, 0, 1000);
  if nivel < 1 or p_pontos > nivel * 5 - gasto then raise exception 'reserva_insuficiente' using errcode = '23514'; end if;

  if proprio then
    para := de;
  else
    select * into t from public.character_sheets c where c.character_id = p_alvo and c.campaign_id = o.campaign_id;
    if not found or (private.npc_do_compendio(p_alvo) and not public.is_master(o.campaign_id)) then raise exception 'alvo_invalido' using errcode = 'P0002'; end if;
    para := t.draft;
  end if;
  if private_ficha.morto(p_alvo, para) then raise exception 'personagem_morto' using errcode = '23514'; end if;

  pv := private_ficha.inteiro(para -> 'currentHp', 0, 0, 1000000); novo_pv := pv;
  if p_modo = 'curar' then
    maximo := case when jsonb_typeof(para -> 'pvMaximo') = 'number' then private_ficha.inteiro(para -> 'pvMaximo', 1, 1, 1000000) end;
    if maximo is null then select k.max_hp into maximo from public.character_combat_status k where k.character_id = p_alvo; end if;
    if maximo is null or maximo < 1 then raise exception 'maximo_desconhecido' using errcode = '23514'; end if;
    maximo := least(maximo, private_ficha.teto_pv(para));
    if pv < maximo then novo_pv := least(maximo, pv + p_pontos); end if;
  end if;

  select left(coalesce(nullif(btrim(n.title), ''), 'outro personagem'), 60) into nome_alvo from public.notes n where n.id = p_alvo;
  select left(coalesce(nullif(btrim(n.title), ''), 'outro personagem'), 60) into nome_origem from public.notes n where n.id = p_character_id;
  texto := case when p_modo = 'curar' then 'Cura pelas Mãos: ' || p_pontos || ' pontos' else 'Cura pelas Mãos: neutralizou veneno ou doença (5 pontos)' end;
  de := de || jsonb_build_object('spentResources',
        coalesce(de -> 'spentResources', '{}'::jsonb) || jsonb_build_object('lay-on-hands', gasto + p_pontos));

  if proprio then
    de := private_ficha.com_movimento(de || jsonb_build_object('currentHp', novo_pv), texto, null);
  else
    de := private_ficha.com_movimento(de, texto || ' em ' || coalesce(nome_alvo, 'outro personagem'), null);
    para := para || jsonb_build_object('currentHp', novo_pv);
    para := private_ficha.com_movimento(para, case when p_modo = 'curar'
        then 'Recebeu Cura pelas Mãos de ' || coalesce(nome_origem, 'outro personagem') || ': +' || greatest(0, novo_pv - pv) || ' PV'
        else coalesce(nome_origem, 'Outro personagem') || ' neutralizou um veneno ou doença com Cura pelas Mãos' end, null);
    perform private_ficha.gravar(p_alvo, para, p_operacao, 'consumo');
  end if;
  o := private_ficha.gravar(p_character_id, de, p_operacao, 'consumo');
  return private_ficha.resultado_item(o);
end $$;
revoke all on function public.curar_com_maos(uuid, uuid, integer, text, uuid) from public, anon;
grant execute on function public.curar_com_maos(uuid, uuid, integer, text, uuid) to authenticated;
