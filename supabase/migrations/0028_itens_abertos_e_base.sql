-- 0028 — PROPOSTA, NÃO APLICADA. Requer 0027. Aplicar somente com autorização do responsável, seguindo docs/APLICAR-0028.md.
-- Itens (decisão de 04/12/2026): 1) o jogador acrescenta ao próprio inventário qualquer item do catálogo oficial, mágico ou mundano;
-- 2) a aparência não identificada leva a imagem original por caminho opaco; 3) entrega e loot gravam a base mundana escolhida;
-- 4) entrega já identificada de item com base. Aditiva: nenhum dado existente é alterado. Nenhuma tabela nova.
-- Reversão em supabase/rollback/0028_itens_abertos_e_base_down.sql.
begin;
do $$ begin
 if to_regprocedure('public.codex_items_capability()') is null then raise exception 'migracao_0028_exige_0027'; end if;
 if to_regprocedure('public.codex_open_items_capability()') is not null then raise exception 'migracao_0028_ja_aplicada'; end if;
end $$;

create function public.codex_open_items_capability() returns boolean language sql stable security invoker set search_path='' as $$ select true $$;
revoke all on function public.codex_open_items_capability() from public,anon;
grant execute on function public.codex_open_items_capability() to authenticated;

-- os 344 itens com raridade (inclusive Escudo +1, +2 e +3) entram na lista que o jogador pode acrescentar (os mundanos já estavam)
insert into private_ficha.itens_livres (item_id) values
  ('shield-1'), ('shield-2'), ('shield-3'),
  ('adamantine-armor'), ('ammunition-1'), ('ammunition-2'), ('ammunition-3'), ('amulet-of-health'),
  ('amulet-of-proof-against-detection-and-location'), ('amulet-of-the-planes'), ('animated-shield'), ('apparatus-of-the-crab'), ('armor-1'),
  ('armor-2'), ('armor-3'), ('armor-of-invulnerability'), ('armor-of-resistance'), ('armor-of-vulnerability'),
  ('arrow-catching-shield'), ('arrow-of-slaying'), ('bag-of-beans'), ('bag-of-devouring'), ('bag-of-holding'),
  ('bag-of-tricks-gray'), ('bag-of-tricks-rust'), ('bag-of-tricks-tan'), ('bead-of-force'), ('belt-of-dwarvenkind'),
  ('belt-of-giant-strength-cloud'), ('belt-of-giant-strength-fire'), ('belt-of-giant-strength-frost'), ('belt-of-giant-strength-hill'), ('belt-of-giant-strength-stone'),
  ('belt-of-giant-strength-storm'), ('berserker-axe'), ('boots-of-elvenkind'), ('boots-of-levitation'), ('boots-of-speed'),
  ('boots-of-striding-and-springing'), ('boots-of-the-winterlands'), ('bowl-of-commanding-water-elementals'), ('bracers-of-archery'), ('bracers-of-defense'),
  ('brazier-of-commanding-fire-elementals'), ('brooch-of-shielding'), ('broom-of-flying'), ('candle-of-invocation'), ('cape-of-the-mountebank'),
  ('carpet-of-flying-3x5'), ('carpet-of-flying-4x6'), ('carpet-of-flying-5x7'), ('carpet-of-flying-6x9'), ('censer-of-controlling-air-elementals'),
  ('chime-of-opening'), ('circlet-of-blasting'), ('cloak-of-arachnida'), ('cloak-of-displacement'), ('cloak-of-elvenkind'),
  ('cloak-of-protection'), ('cloak-of-the-bat'), ('cloak-of-the-manta-ray'), ('crystal-ball-of-mind-reading'), ('crystal-ball-of-telepathy'),
  ('crystal-ball-of-true-seeing'), ('cube-of-force'), ('cubic-gate'), ('dagger-of-venom'), ('dancing-sword'),
  ('decanter-of-endless-water'), ('deck-of-illusions'), ('deck-of-many-things'), ('defender'), ('demon-armor'),
  ('dimensional-shackles'), ('dragon-scale-mail-black'), ('dragon-scale-mail-blue'), ('dragon-scale-mail-brass'), ('dragon-scale-mail-bronze'),
  ('dragon-scale-mail-copper'), ('dragon-scale-mail-gold'), ('dragon-scale-mail-green'), ('dragon-scale-mail-red'), ('dragon-scale-mail-silver'),
  ('dragon-scale-mail-white'), ('dragon-slayer'), ('dust-of-disappearance'), ('dust-of-dryness'), ('dust-of-sneezing-and-choking'),
  ('dwarven-plate'), ('dwarven-thrower'), ('efficient-quiver'), ('efreeti-bottle'), ('elemental-gem-air'),
  ('elemental-gem-earth'), ('elemental-gem-fire'), ('elemental-gem-water'), ('elven-chain'), ('eversmoking-bottle'),
  ('eyes-of-charming'), ('eyes-of-minute-seeing'), ('eyes-of-the-eagle'), ('feather-token-anchor'), ('feather-token-bird'),
  ('feather-token-fan'), ('feather-token-swan-boat'), ('feather-token-tree'), ('feather-token-whip'), ('figurine-of-wondrous-power-bronze-griffon'),
  ('figurine-of-wondrous-power-ebony-fly'), ('figurine-of-wondrous-power-golden-lions'), ('figurine-of-wondrous-power-ivory-goats'), ('figurine-of-wondrous-power-marble-elephant'), ('figurine-of-wondrous-power-obsidian-steed'),
  ('figurine-of-wondrous-power-onyx-dog'), ('figurine-of-wondrous-power-serpentine-owl'), ('figurine-of-wondrous-power-silver-raven'), ('flame-tongue'), ('folding-boat'),
  ('frost-brand'), ('gauntlets-of-ogre-power'), ('gem-of-brightness'), ('gem-of-seeing'), ('giant-slayer'),
  ('glamoured-studded-leather-armor'), ('gloves-of-missile-snaring'), ('gloves-of-swimming-and-climbing'), ('goggles-of-night'), ('hammer-of-thunderbolts'),
  ('handy-haversack'), ('hat-of-disguise'), ('headband-of-intellect'), ('helm-of-brilliance'), ('helm-of-comprehending-languages'),
  ('helm-of-telepathy'), ('helm-of-teleportation'), ('holy-avenger'), ('horn-of-blasting'), ('horn-of-valhalla-brass'),
  ('horn-of-valhalla-bronze'), ('horn-of-valhalla-iron'), ('horn-of-valhalla-silver'), ('horseshoes-of-a-zephyr'), ('horseshoes-of-speed'),
  ('immovable-rod'), ('instant-fortress'), ('ioun-stone-of-absorption'), ('ioun-stone-of-agility'), ('ioun-stone-of-awareness'),
  ('ioun-stone-of-fortitude'), ('ioun-stone-of-greater-absorption'), ('ioun-stone-of-insight'), ('ioun-stone-of-intellect'), ('ioun-stone-of-leadership'),
  ('ioun-stone-of-mastery'), ('ioun-stone-of-protection'), ('ioun-stone-of-regeneration'), ('ioun-stone-of-reserve'), ('ioun-stone-of-strength'),
  ('ioun-stone-of-sustenance'), ('iron-bands-of-binding'), ('iron-flask'), ('javelin-of-lightning'), ('lantern-of-revealing'),
  ('luck-blade'), ('mace-of-disruption'), ('mace-of-smiting'), ('mace-of-terror'), ('mantle-of-spell-resistance'),
  ('manual-of-bodily-health'), ('manual-of-gainful-exercise'), ('manual-of-golems-clay'), ('manual-of-golems-flesh'), ('manual-of-golems-iron'),
  ('manual-of-golems-stone'), ('manual-of-quickness-of-action'), ('marvelous-pigments'), ('medallion-of-thoughts'), ('mirror-of-life-trapping'),
  ('mithral-armor'), ('necklace-of-adaptation'), ('necklace-of-fireballs'), ('necklace-of-prayer-beads'), ('nine-lives-stealer'),
  ('oathbow'), ('oil-of-etherealness'), ('oil-of-sharpness'), ('oil-of-slipperiness'), ('orb-of-dragonkind'),
  ('pearl-of-power'), ('periapt-of-health'), ('periapt-of-proof-against-poison'), ('periapt-of-wound-closure'), ('philter-of-love'),
  ('pipes-of-haunting'), ('pipes-of-the-sewers'), ('plate-armor-of-etherealness'), ('portable-hole'), ('potion-of-animal-friendship'),
  ('potion-of-clairvoyance'), ('potion-of-climbing'), ('potion-of-diminution'), ('potion-of-flying'), ('potion-of-gaseous-form'),
  ('potion-of-giant-strength-cloud'), ('potion-of-giant-strength-fire'), ('potion-of-giant-strength-frost'), ('potion-of-giant-strength-hill'), ('potion-of-giant-strength-stone'),
  ('potion-of-giant-strength-storm'), ('potion-of-growth'), ('potion-of-healing-common'), ('potion-of-healing-greater'), ('potion-of-healing-superior'),
  ('potion-of-healing-supreme'), ('potion-of-heroism'), ('potion-of-invisibility'), ('potion-of-mind-reading'), ('potion-of-poison'),
  ('potion-of-resistance-acid'), ('potion-of-resistance-cold'), ('potion-of-resistance-fire'), ('potion-of-resistance-force'), ('potion-of-resistance-lightning'),
  ('potion-of-resistance-necrotic'), ('potion-of-resistance-poison'), ('potion-of-resistance-psychic'), ('potion-of-resistance-radiant'), ('potion-of-resistance-thunder'),
  ('potion-of-speed'), ('potion-of-water-breathing'), ('restorative-ointment'), ('ring-of-animal-influence'), ('ring-of-djinni-summoning'),
  ('ring-of-elemental-command-air'), ('ring-of-elemental-command-earth'), ('ring-of-elemental-command-fire'), ('ring-of-elemental-command-water'), ('ring-of-evasion'),
  ('ring-of-feather-falling'), ('ring-of-free-action'), ('ring-of-invisibility'), ('ring-of-jumping'), ('ring-of-mind-shielding'),
  ('ring-of-protection'), ('ring-of-regeneration'), ('ring-of-resistance-acid'), ('ring-of-resistance-cold'), ('ring-of-resistance-fire'),
  ('ring-of-resistance-force'), ('ring-of-resistance-lightning'), ('ring-of-resistance-necrotic'), ('ring-of-resistance-poison'), ('ring-of-resistance-psychic'),
  ('ring-of-resistance-radiant'), ('ring-of-resistance-thunder'), ('ring-of-shooting-stars'), ('ring-of-spell-storing'), ('ring-of-spell-turning'),
  ('ring-of-swimming'), ('ring-of-telekinesis'), ('ring-of-the-ram'), ('ring-of-three-wishes'), ('ring-of-warmth'),
  ('ring-of-water-walking'), ('ring-of-x-ray-vision'), ('robe-of-eyes'), ('robe-of-scintillating-colors'), ('robe-of-stars'),
  ('robe-of-the-archmagi'), ('robe-of-useful-items'), ('rod-of-absorption'), ('rod-of-alertness'), ('rod-of-lordly-might'),
  ('rod-of-rulership'), ('rod-of-security'), ('rope-of-climbing'), ('rope-of-entanglement'), ('scarab-of-protection'),
  ('scimitar-of-speed'), ('shield-of-missile-attraction'), ('slippers-of-spider-climbing'), ('sovereign-glue'), ('spell-scroll-1st'),
  ('spell-scroll-2nd'), ('spell-scroll-3rd'), ('spell-scroll-4th'), ('spell-scroll-5th'), ('spell-scroll-6th'),
  ('spell-scroll-7th'), ('spell-scroll-8th'), ('spell-scroll-9th'), ('spell-scroll-cantrip'), ('spellguard-shield'),
  ('sphere-of-annihilation'), ('staff-of-charming'), ('staff-of-fire'), ('staff-of-frost'), ('staff-of-healing'),
  ('staff-of-power'), ('staff-of-striking'), ('staff-of-swarming-insects'), ('staff-of-the-magi'), ('staff-of-the-python'),
  ('staff-of-the-woodlands'), ('staff-of-thunder-and-lightning'), ('staff-of-withering'), ('stone-of-controlling-earth-elementals'), ('stone-of-good-luck-luckstone'),
  ('sun-blade'), ('sword-of-life-stealing'), ('sword-of-sharpness'), ('sword-of-wounding'), ('talisman-of-pure-good'),
  ('talisman-of-the-sphere'), ('talisman-of-ultimate-evil'), ('tome-of-clear-thought'), ('tome-of-leadership-and-influence'), ('tome-of-understanding'),
  ('trident-of-fish-command'), ('universal-solvent'), ('vicious-weapon'), ('vorpal-sword'), ('wand-of-binding'),
  ('wand-of-enemy-detection'), ('wand-of-fear'), ('wand-of-fireballs'), ('wand-of-lightning-bolts'), ('wand-of-magic-detection'),
  ('wand-of-magic-missiles'), ('wand-of-paralysis'), ('wand-of-polymorph'), ('wand-of-secrets'), ('wand-of-the-war-mage-1'),
  ('wand-of-the-war-mage-2'), ('wand-of-the-war-mage-3'), ('wand-of-web'), ('wand-of-wonder'), ('weapon-1'),
  ('weapon-2'), ('weapon-3'), ('well-of-many-worlds'), ('wind-fan'), ('winged-boots'),
  ('wings-of-flying')
on conflict do nothing;

create or replace function private_ficha.mascarar(p_campaign uuid,p_definition text,p_mask jsonb) returns text
language plpgsql security definer set search_path='' as $$
declare token text:='unid-'||replace(gen_random_uuid()::text,'-',''); b jsonb:=p_mask->'base';
begin
 if jsonb_typeof(p_mask)<>'object' then raise exception 'operacao_invalida' using errcode='23514'; end if;
 -- a aparência mundana (ataque, dano, CA) nunca leva nome, raridade nem propriedades mágicas
 if b is not null and jsonb_typeof(b)<>'null' and (jsonb_typeof(b)<>'object' or octet_length(b::text)>4000
    or exists(select 1 from jsonb_object_keys(b) k where k not in ('categoria','arma','armadura','imagem'))
    or coalesce(b->>'categoria','') not in ('arma','armadura','escudo','equipamento')) then raise exception 'operacao_invalida' using errcode='23514'; end if;
 -- a imagem original viaja por um caminho opaco do armazenamento público: nunca o identificador do item
 if b is not null and jsonb_typeof(b)='object' and b ? 'imagem' and coalesce(b->>'imagem','') !~ '^itens/[0-9a-f-]{36}\.(png|jpg|webp)$' then
  raise exception 'operacao_invalida' using errcode='23514'; end if;
 insert into private_ficha.mascaras(token,campaign_id,definition_id,nome,descricao,peso,base)
  values(token,p_campaign,p_definition,btrim(p_mask->>'nome'),coalesce(p_mask->>'descricao',''),case when jsonb_typeof(p_mask->'peso')='number' then (p_mask->>'peso')::numeric end,
   case when jsonb_typeof(b)='object' then b end);
 return token;
end $$;

create or replace function public.codex_definitions_for(p_campaign uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare master boolean;
begin
 if auth.uid() is null or not public.is_member(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 master:=public.is_master(p_campaign);
 return coalesce((
  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('kind',d.kind,'definitionId',d.definition_id,
    'baseId',case when master then d.base_id end,'version',d.version,
    'data',jsonb_build_object('definition',d.data->'definition','descricao',d.data->'descricao'))) order by d.updated_at,d.definition_id)
  from public.campaign_definitions d where d.campaign_id=p_campaign and (master
   -- definições de criaturas são exclusivas do mestre, mesmo com a página totalmente revelada
   or (d.kind='item' and exists(select 1 from public.campaign_known_items k where k.campaign_id=p_campaign and k.definition_id=d.definition_id))
   or (d.kind='item' and exists(select 1 from public.campaign_codex c join public.notes n on n.id=c.id
        where c.campaign_id=p_campaign and c.category=d.kind and c.system_id='dnd5e-2014' and c.definition_id=d.definition_id
         and c.visible and c.deleted_at is null and n.deleted_at is null and public.codex_identified(c.revealed,n.meta->'sheet')))
   or (d.kind='item' and exists(select 1 from private_ficha.itens_vistos v join public.character_sheets s on s.character_id=v.character_id
        where s.campaign_id=p_campaign and s.owner_id=auth.uid() and v.item_id=d.definition_id)))
 ),'[]'::jsonb) || coalesce((
  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('kind','item','definitionId',m.token,'version',1,'mask',true,
    'identifiesAs',case when master then m.definition_id end,
    'document',case when m.definition_id ~ '^custom-desc-(carta|mapa|livro|diario-encontrado|documento|objeto-relevante)-' then true end,
    'data',jsonb_build_object('definition',jsonb_strip_nulls(jsonb_build_object('id',m.token,'en','Unidentified','nome',m.nome,'categoria',coalesce(m.base->>'categoria','equipamento'),'raridade','mundano','peso',m.peso,'arma',m.base->'arma','armadura',m.base->'armadura','imagem',m.base->'imagem')),
      'descricao',nullif(m.descricao,'')))) order by m.created_at,m.token)
  from private_ficha.mascaras m where m.campaign_id=p_campaign and m.identified_at is null and (master
   or exists(select 1 from private_ficha.itens_vistos v join public.character_sheets s on s.character_id=v.character_id
        where s.campaign_id=p_campaign and s.owner_id=auth.uid() and v.item_id=m.token))
 ),'[]'::jsonb);
end $$;

create or replace function public.codex_grant_item(p_campaign uuid,p_character uuid,p_definition_id text,p_quantity integer,p_mask jsonb,p_operation uuid) returns void
language plpgsql security definer set search_path='' as $$
declare s public.character_sheets; d jsonb; item_id text; unidade jsonb; novos jsonb:='[]'::jsonb; base_id text; oculto boolean:=p_mask is not null and coalesce(p_mask->>'identificado','')<>'true';
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 if p_operation is null or p_quantity is null or p_quantity not between 1 and 1000 or (p_mask is not null and coalesce(p_mask->>'identificado','')<>'true' and p_quantity>20)
   or coalesce(p_definition_id,'') !~ '^[a-z0-9]+([.-][a-z0-9]+)*$' or length(p_definition_id)>200 or p_definition_id like 'unid-%' then
  raise exception 'operacao_invalida' using errcode='23514'; end if;
 if p_definition_id like 'custom-%' and not exists(select 1 from public.campaign_definitions x where x.campaign_id=p_campaign and x.kind='item' and x.definition_id=p_definition_id) then
  raise exception 'definicao_inexistente' using errcode='P0002'; end if;
 select * into s from public.character_sheets c where c.character_id=p_character and c.campaign_id=p_campaign for update;
 if not found then raise exception 'destino_invalido' using errcode='P0002'; end if;
 if p_operation::text=any(s.operacoes) then return; end if;
 base_id:=nullif(p_mask->>'baseItemId','');
 if base_id is not null and (base_id !~ '^[a-z0-9]+([.-][a-z0-9]+)*$' or length(base_id)>200) then raise exception 'operacao_invalida' using errcode='23514'; end if;
 for n in 1..case when not oculto then 1 else p_quantity end loop
  item_id:=case when not oculto then p_definition_id else private_ficha.mascarar(p_campaign,p_definition_id,p_mask-'baseItemId'-'identificado') end;
  unidade:=jsonb_strip_nulls(jsonb_build_object('id',gen_random_uuid()::text,'itemId',item_id,'quantity',case when not oculto then p_quantity else 1 end,'equipped',false,'origin','acquired','baseItemId',base_id));
  novos:=novos||jsonb_build_array(unidade);
 end loop;
 d:=jsonb_set(s.draft,'{inventory}',private_ficha.lista(s.draft->'inventory')||novos);
 d:=private_ficha.com_movimento(d,'Recebeu '||p_quantity||'× {item} do mestre',item_id);
 perform private_ficha.gravar(p_character,d,p_operation,'transferencia');
end $$;

create or replace function public.codex_loot_deliver(p_campaign uuid,p_encounter text,p_line text,p_target uuid,p_quantity int,p_mask jsonb,p_operation uuid,p_encounter_version bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare enc public.campaign_encounters; c public.campaign_codex; s public.character_sheets; v public.codex_npc_inventory;
 posicao int; indice int; linha jsonb; ficha boolean; feito boolean; total int; dado int; moeda text; saido jsonb; item_id text; novos jsonb:='[]'::jsonb; base_item jsonb; d jsonb; unidades int;
begin
 if auth.uid() is null or not public.is_master(p_campaign) then raise exception 'sem_permissao' using errcode='42501'; end if;
 if p_operation is null or p_target is null or p_quantity is null or p_quantity not between 1 and 9999 then raise exception 'operacao_invalida' using errcode='23514'; end if;
 select * into enc from public.campaign_encounters e where e.campaign_id=p_campaign for update;
 if not found then raise exception 'encontro_indisponivel' using errcode='P0002'; end if;
 select t.n-1 into posicao from jsonb_array_elements(enc.state->'encontros') with ordinality t(e,n) where t.e->>'id'=p_encounter;
 if posicao is null then raise exception 'encontro_indisponivel' using errcode='P0002'; end if;
 select t.n-1,t.l into indice,linha from jsonb_array_elements(coalesce(enc.state->'encontros'->posicao->'atual'->'loot','[]'::jsonb)) with ordinality t(l,n) where t.l->>'id'=p_line;
 if linha is null then raise exception 'loot_indisponivel' using errcode='P0002'; end if;
 select * into s from public.character_sheets x where x.character_id=p_target and x.campaign_id=p_campaign for update;
 ficha:=found;
 if ficha then feito:=p_operation::text=any(s.operacoes);
 else v:=public.codex_npc_inventory_row(p_campaign,p_target); feito:=p_operation::text=any(v.operations); end if;
 if feito then return jsonb_build_object('encounterVersion',enc.version); end if;   -- resposta perdida ou página recarregada
 total:=(linha->>'quantidade')::int; dado:=coalesce((linha->>'distribuida')::int,0);
 if dado>=total then raise exception 'loot_ja_distribuido'; end if;
 if p_quantity>total-dado then raise exception 'quantidade_insuficiente'; end if;
 if enc.version is distinct from p_encounter_version then raise exception 'conflito_de_encontro'; end if;
 moeda:=linha->>'moeda';
 if linha->>'descobertaId' is not null then
  select * into c from public.campaign_codex where id=(linha->>'descobertaId')::uuid and campaign_id=p_campaign and category='discovery' and deleted_at is null;
  if c.id is null or c.object_definition_id is null then raise exception 'objeto_inexistente' using errcode='P0002'; end if;
  if p_quantity<>1 then raise exception 'quantidade_insuficiente'; end if;
  if exists(select 1 from private_ficha.objeto_onde(p_campaign,coalesce(c.object_instance,''),c.object_definition_id) h where h.holder<>p_target) then raise exception 'objeto_com_outro_dono'; end if;
  perform public.codex_object_give(p_campaign,c.id,p_target,p_mask,p_operation);
 elsif moeda is not null then
  if moeda not in ('cp','sp','gp') then raise exception 'moedas_invalidas'; end if;
  if ficha then
   d:=jsonb_set(s.draft,'{currency}',coalesce(s.draft->'currency','{}'::jsonb)||jsonb_build_object(moeda,coalesce((s.draft#>>array['currency',moeda])::int,0)+p_quantity));
   perform private_ficha.gravar(p_target,d,p_operation,'transferencia');
  else
   update public.codex_npc_inventory set coins=coins||jsonb_build_object(moeda,coalesce((coins->>moeda)::int,0)+p_quantity) where note_id=p_target;
   perform public.codex_npc_inventory_done(p_target,p_operation);
  end if;
 else
  -- o que foi coletado de um NPC continua sendo o mesmo item: aparência, base e nome próprio vêm junto
  select sl.item into saido from private_ficha.objetos_soltos sl where sl.campaign_id=p_campaign and sl.object_instance='premio:'||(linha->>'lootId');
  item_id:=coalesce(saido->>'itemId',linha->>'itemId','item-personalizado');
  if item_id !~ '^[a-z0-9]+([.-][a-z0-9]+)*$' or length(item_id)>200 then raise exception 'operacao_invalida' using errcode='23514'; end if;
  base_item:=jsonb_strip_nulls(jsonb_build_object('equipped',false,'origin','acquired','baseItemId',coalesce(p_mask->>'baseItemId',saido->>'baseItemId'),
    'customName',coalesce(saido->>'customName',case when saido is null and linha->>'itemId' is null then left(linha->>'nome',120) end)));
  if p_mask->>'baseItemId' is not null and (p_mask->>'baseItemId') !~ '^[a-z0-9]+([.-][a-z0-9]+)*$' then raise exception 'operacao_invalida' using errcode='23514'; end if;
  if p_mask is not null and coalesce(p_mask->>'identificado','')<>'true' and item_id not like 'unid-%' and item_id<>'item-personalizado' then
   if p_quantity>20 then raise exception 'operacao_invalida' using errcode='23514'; end if;
   for unidades in 1..p_quantity loop
    novos:=novos||jsonb_build_array(base_item||jsonb_build_object('id',gen_random_uuid()::text,'itemId',private_ficha.mascarar(p_campaign,item_id,p_mask-'baseItemId'-'identificado'),'quantity',1));
   end loop;
  else
   novos:=jsonb_build_array(base_item||jsonb_build_object('id',gen_random_uuid()::text,'itemId',item_id,'quantity',p_quantity));
  end if;
  if ficha then
   d:=jsonb_set(s.draft,'{inventory}',private_ficha.lista(s.draft->'inventory')||novos);
   perform private_ficha.gravar(p_target,private_ficha.com_movimento(d,'Recebeu '||p_quantity||'× {item} do loot',novos->0->>'itemId'),p_operation,'transferencia');
  else
   update public.codex_npc_inventory set items=items||novos where note_id=p_target;
   perform public.codex_npc_inventory_done(p_target,p_operation);
  end if;
 end if;
 update public.campaign_encounters set state=jsonb_set(enc.state,array['encontros',posicao::text,'atual','loot',indice::text],
   linha||jsonb_build_object('encontrado',true,'coletada',greatest(coalesce((linha->>'coletada')::int,0),dado+p_quantity),'distribuida',dado+p_quantity,
     'entregue',coalesce((linha->>'entregue')::int,0)+p_quantity),false),version=enc.version+1 where campaign_id=p_campaign;
 return jsonb_build_object('encounterVersion',enc.version+1);
end $$;
commit;
