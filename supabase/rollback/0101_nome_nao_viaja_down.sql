-- Reverte a 0101: volta `private_ficha.projetar` ao texto da 0031.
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
    'name', private_ficha.campo(st -> 'name', ficha ->> 'name'),
    'surname', null, 'race', raca, 'characterClass', classe,
    'level', private_ficha.campo(st -> 'level', ficha ->> 'level'),
    'description', descricao)
    || origem
    || case when ficha ->> 'nameDisplay' in ('alias', 'both') then jsonb_build_object('display', ficha ->> 'nameDisplay') else '{}'::jsonb end);
end $$;
