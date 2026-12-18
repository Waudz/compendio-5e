-- 0101 (PROPOSTA, NÃO APLICADA): o nome real não viaja para o aparelho do jogador quando a exibição é "só a alcunha".
-- Hoje o cartão público (`notes.meta.identidadePublica.card`) guarda o nome da ficha mesmo quando o dono escolheu exibir só a alcunha:
-- a tela esconde, mas o dado chega ao aparelho. Esta migração só troca o texto de `private_ficha.projetar` (a mesma função da 0031):
-- se a exibição é "alias" e há alcunha pública, o campo `name` do cartão fica vazio. O título derivado não muda (já usava a alcunha).
-- Nenhum dado existente muda por si: o cartão é recalculado no próximo salvamento da ficha. Linhas já salvas: ver
-- o passo de dados abaixo (rodado como mestre, uma vez). Rollback: supabase/rollback/0101_nome_nao_viaja_down.sql. Sem begin/commit.
create or replace function private_ficha.projetar(meta jsonb, ficha jsonb, campanha uuid) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare
  real_ constant jsonb := '{"mode":"real"}'::jsonb;
  antigo jsonb := coalesce(meta #> '{identidadePublica,card}', '{}'::jsonb);
  st jsonb := coalesce(meta #> '{identidadePublica,settings}', jsonb_build_object('imageUrl', null, 'title', '', 'name', real_, 'surname', real_, 'race', real_, 'characterClass', real_, 'description', ''));
  raca text; classe text; descricao text; vis jsonb; origem jsonb := '{}'::jsonb; par record;
begin
  st := st || jsonb_build_object('level', coalesce(st -> 'level', real_));
  -- os nomes em português de raça e classe vêm da ficha (`publicLabels`); sem eles, mantém o que já estava publicado
  raca := private_ficha.campo(st -> 'race', coalesce(ficha #>> '{publicLabels,race}', antigo ->> 'race'));
  classe := private_ficha.campo(st -> 'characterClass', coalesce(ficha #>> '{publicLabels,characterClass}', antigo ->> 'characterClass'));
  -- visibilidade por campo (0031): sem escolha, só a descrição é pública; a descrição escondida não fica na linha pública
  vis := case when jsonb_typeof(st -> 'visibility') = 'object' then st -> 'visibility' end;
  descricao := case when vis -> 'description' is distinct from 'false'::jsonb then coalesce(st ->> 'description', '') else '' end;
  for par in select * from (values ('occupation', 'ocupacao'), ('birthplace', 'naturalidade'), ('residence', 'residencia')) as t(publica, ficha_) loop
    if vis -> par.publica = 'true'::jsonb and nullif(btrim(ficha #>> array['story', par.ficha_]), '') is not null then
      origem := origem || jsonb_build_object(par.publica, left(btrim(ficha #>> array['story', par.ficha_]), 120));
    end if;
  end loop;
  return jsonb_build_object('settings', jsonb_build_object(
      'imageUrl', null, 'title', '', 'name', private_ficha.escolha(st -> 'name'), 'surname', private_ficha.escolha(st -> 'surname'),
      'race', private_ficha.escolha(st -> 'race'), 'characterClass', private_ficha.escolha(st -> 'characterClass'),
      'level', private_ficha.escolha(st -> 'level'), 'description', descricao)
      || case when vis is null then '{}'::jsonb else jsonb_build_object('visibility', vis) end,
    'card', jsonb_build_object(
    'imageUrl', private_ficha.retrato(ficha ->> 'portrait', campanha),
    'title', coalesce(private_ficha.campo(st -> 'surname', ficha ->> 'nickname'), ''),
    -- com a exibição "só a alcunha" e uma alcunha pública, o nome não é mostrado: também não vai no pacote que o jogador recebe
    'name', case when ficha ->> 'nameDisplay' = 'alias' and private_ficha.campo(st -> 'surname', ficha ->> 'nickname') is not null then null
                 else private_ficha.campo(st -> 'name', ficha ->> 'name') end,
    'surname', null, 'race', raca, 'characterClass', classe,
    'level', private_ficha.campo(st -> 'level', ficha ->> 'level'),
    'description', descricao)
    || origem
    || case when ficha ->> 'nameDisplay' in ('alias', 'both') then jsonb_build_object('display', ficha ->> 'nameDisplay') else '{}'::jsonb end);
end $$;

-- PASSO DE DADOS (não faz parte da migração; o mestre roda uma vez, com a identidade do mestre, porque o guarda de notas bloqueia UPDATE sem mestre):
-- update public.notes n set meta = jsonb_set(n.meta, '{identidadePublica,card,name}', 'null'::jsonb)
--  where n.meta #>> '{identidadePublica,card,display}' = 'alias'
--    and nullif(btrim(n.meta #>> '{identidadePublica,card,title}'), '') is not null
--    and n.meta #>> '{identidadePublica,card,name}' is not null;
