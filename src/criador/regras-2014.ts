/** Regras de personagem versionadas; não publica nem altera o catálogo geral. */
import { textoEditorial } from '../catalogue/editorial';
import { TRACOS_EXTRA } from './racas-extra';
import { DOMINIOS_EXTRA } from './dominios-extra';
import './subclasses-extra';
import { ehSubclassePropria, registrarSubclassesProprias } from './subclasses-proprias';
import snapshot from './data/character-2014.json';
import { BONUS_DE_TALENTO, IDS_DE_TALENTO, PRE_REQUISITOS_TALENTO, TALENTOS_2014, TALENTOS_REPETIVEIS } from './talentos-2014';
import { ataqueDesarmado, valoresDeClasse, type ValorDeClasse } from './valoresDeClasse';
import { classesPorNivel, ehMulticlasse, escolhaGenerica, nivelNaClasse, niveisParaAtributos, niveisPorClasse, prefixoDaClasse, semPrefixo, visoes } from './classes-do-personagem';
import { espacosDeMagia, magiaDePacto, proficienciasAoEntrar } from './multiclasse-2014';
import type {
  CharacterCatalog,
  CharacterDraft,
  CharacterSheet,
  InventoryEntry,
  StableChoice,
} from '../rules/character-domain';
import { createCharacterSheet } from '../rules/character-domain';
import type { Ability, Grant } from '../rules/character-build-pilot';
import { rotuloAtributo } from './rotulos';
import { srdItem, itemParaRegras, ehArmaDeMonge, exigeSintonia } from '../catalogue/srd-2014-items';
import { ferramentasDaCategoria, origem2014, ROTULO_CATEGORIA, ROTULO_VEICULO } from './origens-2014';
import { modifier } from '../rules/character-build-pilot';
import {
  coreClassAsiAdvancements,
  type CoreClass,
} from '../rules/class-asi-2014';

export const VERSION_2014 = 'character-srd-2014-v2';
type Effect = {
  type: string;
  category?: string;
  target?: string;
  id?: string;
  choose?: number;
  grants?: string;
  from?: string[];
  ability?: Ability;
  value?: number;
  max?: number;
  term?: number;
  spell?: string;
  minLevel?: number;
  spellLevel?: number;
  spellUpTo?: number;
  spellClass?: string;
  ritual?: boolean;
};
type Feature = {
  id: string;
  nome?: string;
  en?: string;
  descricao?: string;
  desc?: string;
  effects: Effect[];
  data: {
    level?: number;
    prerequisites?: {
      type: string;
      level?: number;
      feature?: string;
      spell?: string;
    }[];
  };
};
type Level = {
  level: number;
  features: string[];
  cantripsKnown?: number;
  spellsKnown?: number;
  spellSlots?: number[];
  classSpecific?: Record<string, unknown>;
};
export type Component = {
  item?: string;
  quantity?: number;
  category?: string;
  count?: number;
};
export type Class2014 = {
  id: string;
  effects: Effect[];
  data: {
    hitDie: number;
    levels: Level[];
    spellcasting?: {
      /** Lista de magias usada, quando não é a da própria classe. */ lista?: string;
      ability: Ability;
      startsAtLevel: number;
      preparation: { type: string };
    };
    startingEquipment: Component[];
    startingChoices: { options: { items: Component[]; requires?: string }[] }[];
  };
};
type Race = {
  index: string;
  name: string;
  speed: number;
  size: string;
  ability_bonuses: { ability_score: { index: Ability }; bonus: number }[];
  languages: { index: string }[];
  language_options?: { choose: number };
  traits: { index: string }[];
};
type Subrace = {
  index: string;
  race: { index: string };
  ability_bonuses: Race['ability_bonuses'];
  racial_traits: { index: string }[];
  /** Deslocamento próprio (em pés), quando difere do da raça. */
  speed?: number;
  /** Humano variante: os bônus da sub-raça entram no lugar dos da raça. */
  substituiAtributos?: boolean;
  /** A raça sem sub-raça continua sendo uma opção ao lado desta. */
  mantemBase?: boolean;
  /** Características da raça que esta sub-raça troca por outra. */
  substitui?: string[];
};
export type Spell2014 = {
  id: string;
  name: string;
  en: string;
  level: number;
  classes: string[];
  description: string;
  details: string;
  ritual: boolean;
};
const data = snapshot as unknown as {
  classes: Class2014[];
  subclasses: {
    id: string;
    parent: string;
    data: {
      levels: { level: number; features: string[] }[];
      spells?: { spell: string; classLevel: number }[];
      expanded?: string[];
    };
    descricao?: string;
    nome?: string;
  }[];
  features: Feature[];
  races: Race[];
  subraces: Subrace[];
  traits: { index: string; name: string; desc: string[] }[];
  spells: Spell2014[];
  weaponProficiencies: Record<string, string[]>;
  itemIds: Record<string, string>;
  itemCategories: Record<
    string,
    {
      category: string;
      weapon?: { category: string; kind: string };
      gear?: { category: string };
      tool?: { category: string };
      type?: string;
    }
  >;
};
export const classes2014 = data.classes;
export const escolhaDeAtributosRaciais2014 = (raca: string) => raca === 'half-elf'
  ? { quantidade: 2, atributos: ['str', 'dex', 'con', 'int', 'wis'] as Ability[] }
  : raca === 'variant-human'
    ? { quantidade: 2, atributos: ['str', 'dex', 'con', 'int', 'wis', 'cha'] as Ability[] }
    : undefined;
/** Bônus de atributo escolhidos pela raça: cada escolha vale o número indicado. */
const BONUS_ESCOLHIDOS: [id: string, valor: number][] = [['racial-abilities', 1], ['racial-ability-major', 2]];
export const spells2014 = [...data.spells].sort(
  (a, b) => a.level - b.level || a.name.localeCompare(b.name, 'pt-BR'),
);
export const nomes2014: Record<string, string> = {
  aberrations: 'Aberrações', beasts: 'Bestas', celestials: 'Celestiais', constructs: 'Constructos', dragons: 'Dragões', elementals: 'Elementais', fey: 'Fadas', fiends: 'Corruptores', giants: 'Gigantes', monstrosities: 'Monstruosidades', oozes: 'Limos', plants: 'Plantas', undead: 'Mortos-vivos', 'two-humanoids': 'Duas raças humanoides',
  arctic: 'Ártico', coast: 'Costa', desert: 'Deserto', forest: 'Floresta', grassland: 'Pradaria', mountain: 'Montanha', swamp: 'Pântano', underdark: 'Subterrâneo',
  gnolls: 'Gnolls', goblinoids: 'Goblinoides', orcs: 'Orcs', elves: 'Elfos', dwarves: 'Anões', gnomes: 'Gnomos', humans: 'Humanos', halflings: 'Halflings', kobolds: 'Kobolds', lizardfolk: 'Povo-lagarto',
  black: 'Negro', blue: 'Azul', brass: 'Latão', bronze: 'Bronze', copper: 'Cobre', gold: 'Ouro', green: 'Verde', red: 'Vermelho', silver: 'Prata', white: 'Branco',
  barbarian: 'Bárbaro',
  bard: 'Bardo',
  cleric: 'Clérigo',
  druid: 'Druida',
  fighter: 'Guerreiro',
  monk: 'Monge',
  paladin: 'Paladino',
  ranger: 'Patrulheiro',
  rogue: 'Ladino',
  sorcerer: 'Feiticeiro',
  warlock: 'Bruxo',
  wizard: 'Mago',
  dwarf: 'Anão',
  'hill-dwarf': 'Anão da Colina',
  'mountain-dwarf': 'Anão da Montanha',
  'wood-elf': 'Elfo da Floresta',
  drow: 'Drow',
  fairy: 'Fada',
  'two-and-one': '+2 em um atributo e +1 em outro',
  'one-each': '+1 em três atributos',
  'stout-halfling': 'Halfling Robusto',
  'forest-gnome': 'Gnomo da Floresta',
  'variant-human': 'Humano Variante',
  elf: 'Elfo',
  'high-elf': 'Elfo Alto',
  halfling: 'Halfling',
  'lightfoot-halfling': 'Halfling Pés Leves',
  human: 'Humano',
  dragonborn: 'Draconato',
  gnome: 'Gnomo',
  'rock-gnome': 'Gnomo da Rocha',
  'half-elf': 'Meio-elfo',
  'half-orc': 'Meio-orc',
  tiefling: 'Tiefling',
  acolyte: 'Acólito',
  custom: 'Origem personalizada',
  berserker: 'Berserker',
  lore: 'Conhecimento',
  life: 'Vida',
  ...Object.fromEntries(DOMINIOS_EXTRA.map((d) => [d.id, d.nome])),
  land: 'Terra',
  champion: 'Campeão',
  'open-hand': 'Mão Espalmada',
  devotion: 'Devoção',
  hunter: 'Caçador',
  thief: 'Ladrão',
  draconic: 'Linhagem Dracônica',
  fiend: 'Corruptor',
  evocation: 'Evocação',
};
export const shortId = (id: string) => id.split('/').at(-1)!;
const idioma2014: Record<string, string> = {
  common: 'Comum',
  dwarvish: 'Anão',
  elvish: 'Élfico',
  giant: 'Gigante',
  gnomish: 'Gnômico',
  goblin: 'Goblin',
  halfling: 'Halfling',
  orc: 'Orc',
  abyssal: 'Abissal',
  celestial: 'Celestial',
  draconic: 'Dracônico',
  'deep-speech': 'Dialeto Subterrâneo',
  infernal: 'Infernal',
  primordial: 'Primordial',
  sylvan: 'Silvestre',
  undercommon: 'Subcomum',
};
const nomeDaSubclasse = (id: string) => data.subclasses.find((s) => s.id === (id.includes('/') ? id : 'srd51:subclass/' + id))?.nome;
export const label2014 = (id: string): string =>
  TALENTOS_2014[id]
    ? TALENTOS_2014[id][0]
    : id.startsWith('language:')
    ? (idioma2014[id.slice(9)] ?? id)
    : id.startsWith('tool:')
      ? (srdItem(data.itemIds['srd51:item/' + id.slice(5)])?.nome ?? id)
      : (idioma2014[id] ??
        nomes2014[shortId(id)] ??
        nomeDaSubclasse(id) ??
        data.features.find((f) => f.id === id)?.nome ??
        data.features.find((f) => f.id === id)?.en ??
        id.replaceAll('-', ' '));
export const modern2014 = (d: CharacterDraft) =>
  d.catalogueVersion === VERSION_2014;
export const selected2014 = (d: CharacterDraft, id: string) =>
  d.decisions.find((c) => c.id === id)?.optionIds ?? [];
export const decide2014 = (
  d: CharacterDraft,
  id: string,
  optionIds: string[],
): CharacterDraft => ({
  ...d,
  decisions: [...d.decisions.filter((c) => c.id !== id), { id, optionIds }],
});
/** Nível em que a classe escolhe a subclasse (o do catálogo). */
export const nivelDaSubclasse2014 = (classId: string) => data.subclasses.find((s) => shortId(s.parent) === classId && !ehSubclassePropria(s.id))?.data.levels[0]?.level ?? 3;
/** Subclasses que este personagem pode escolher na classe: as do catálogo e as próprias guardadas na ficha dele. */
export function subclassesDisponiveis2014(d: CharacterDraft, classId: string) {
  registrarSubclassesProprias(d, nivelDaSubclasse2014);
  const minhas = new Set((d.subclassesProprias ?? []).map((s) => s.id));
  return data.subclasses.filter((s) => shortId(s.parent) === classId && (!ehSubclassePropria(s.id) || minhas.has(shortId(s.id))));
}
// Cavaleiro Místico e Trapaceiro Arcano: a classe passa a conjurar (um terço de conjurador) quando a subclasse é escolhida
const TERCO: Record<string, string> = { fighter: 'eldritch-knight', rogue: 'arcane-trickster' };
const CONHECIDAS = [0, 0, 3, 4, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 11, 11, 12, 13];
const ESPACOS_TERCO = (n: number) => (n < 3 ? [] : n < 4 ? [2] : n < 7 ? [3] : n < 10 ? [4, 2] : n < 13 ? [4, 3] : n < 16 ? [4, 3, 2] : n < 19 ? [4, 3, 3] : [4, 3, 3, 1]);
export const conjuraUmTerco2014 = (d: CharacterDraft) => d.level >= 3 && !!TERCO[d.classId] && selected2014(d, 'subclass')[0] === TERCO[d.classId];
const classesDeTerco = new Map<string, Class2014>();
export const class2014 = (d: CharacterDraft) => {
  if (d.subclassesProprias) registrarSubclassesProprias(d, nivelDaSubclasse2014);
  const c = data.classes.find((c) => shortId(c.id) === d.classId);
  if (!c) throw Error('Classe desconhecida.');
  if (!conjuraUmTerco2014(d)) return c;
  let comMagia = classesDeTerco.get(d.classId);
  if (!comMagia) {
    comMagia = { ...c, data: { ...c.data,
      spellcasting: { startsAtLevel: 3, ability: 'int', preparation: { type: 'known' }, lista: 'wizard' },
      levels: c.data.levels.map((l, i) => (i < 2 ? l : { ...l, cantripsKnown: (i >= 9 ? 3 : 2), spellsKnown: CONHECIDAS[i]!, spellSlots: ESPACOS_TERCO(i + 1) })),
    } } as Class2014;
    classesDeTerco.set(d.classId, comMagia);
  }
  return comMagia;
};
export const races2014 = data.races.flatMap((r) => {
  const sub = data.subraces.filter((s) => s.race.index === r.index);
  const base = !sub.length || sub.some((s) => s.mantemBase) ? [{ id: r.index, name: label2014(r.index) }] : [];
  return [...base, ...sub.map((s) => ({ id: s.index, name: label2014(s.index) }))];
});
/** Raças como aparecem na grade, cada uma com as sub-raças ou variantes. */
export const racasBase2014 = data.races.map((r) => ({
  id: r.index,
  name: label2014(r.index),
  opcoes: races2014.filter((o) => o.id === r.index || data.subraces.some((s) => s.index === o.id && s.race.index === r.index))
    .map((o) => (o.id === 'human' ? { id: o.id, name: 'Humano Padrão' } : o)),
}));
export const grupoDaRaca = (raceId: string) => racasBase2014.find((g) => g.opcoes.some((o) => o.id === raceId)) ?? racasBase2014[0];
/** Resumo da raça escolhida, para o criador. */
export function detalhesDaRaca2014(d: CharacterDraft) {
  const { race, sub } = race2014(d);
  const bonus = d.raceId === 'fairy' ? '+2 e +1, ou +1 em três, à escolha'
    : [...bonusRaciais(d).map((b) => '+' + b.bonus + ' ' + rotuloAtributo(b.ability_score.index)), ...(escolhaDeAtributosRaciais2014(d.raceId) ? ['+1 em dois à escolha'] : [])].join(', ');
  const tracos = raceTraits2014(d).map((t) => t.index);
  const metros = (pes: number) => (pes * 0.3).toLocaleString('pt-BR') + ' m';
  return {
    descricao: textoEditorial('racas', d.raceId) ?? textoEditorial('racas', race.index) ?? '',
    bonus,
    tamanho: race.size === 'Small' ? 'Pequeno' : 'Médio',
    deslocamento: metros(sub?.speed ?? race.speed) + (d.raceId === 'fairy' ? '; voo igual, sem armadura média ou pesada' : ''),
    visao: tracos.includes('superior-darkvision') ? '36 m' : tracos.includes('darkvision') ? '18 m' : '',
    idiomas: [...race.languages.map((l) => label2014(l.index)), ...(race.index === 'human' || race.language_options || d.raceId === 'high-elf' ? ['mais 1 à escolha'] : [])].join(', '),
  };
}
/** Bônus de atributo que a raça e a sub-raça dão sem escolha. */
function bonusRaciais(d: CharacterDraft) {
  const { race, sub } = race2014(d);
  return sub?.substituiAtributos ? sub.ability_bonuses : [...race.ability_bonuses, ...(sub?.ability_bonuses ?? [])];
}
/** Magias que a própria raça concede, por nível do personagem. */
export function magiasRaciais2014(d: Pick<CharacterDraft, 'raceId' | 'level'>): string[] {
  const tabela: Record<string, [string, number][]> = {
    tiefling: [['thaumaturgy', 1], ['hellish-rebuke', 3], ['darkness', 5]],
    drow: [['dancing-lights', 1], ['faerie-fire', 3], ['darkness', 5]],
    'forest-gnome': [['minor-illusion', 1]],
    fairy: [['druidcraft', 1], ['faerie-fire', 3], ['enlarge-reduce', 5]],
  };
  return (tabela[d.raceId] ?? []).filter(([, nivel]) => d.level >= nivel).map(([id]) => id);
}
function race2014(d: CharacterDraft) {
  const sub = data.subraces.find((s) => s.index === d.raceId);
  const race = data.races.find(
    (r) => r.index === (sub?.race.index ?? d.raceId),
  );
  if (!race) throw Error('Raça desconhecida.');
  return { race, sub };
}
export type Choice2014 = {
  id: string;
  name: string;
  count: number;
  kind:
    | 'skill'
    | 'expertise'
    | 'feature'
    | 'spell'
    | 'ability'
    | 'language'
    | 'proficiency';
  options: { id: string; name: string }[];
};
export function features2014(d: CharacterDraft): Feature[] {
  if (ehMulticlasse(d)) return [...new Map(visoes(d).flatMap(features2014).map((f) => [f.id, f])).values()];
  const c = class2014(d),
    sub = data.subclasses.find(
      (s) =>
        shortId(s.id) === selected2014(d, 'subclass')[0] && s.parent === c.id,
    );
  const ids = [
    ...c.data.levels
      .filter((l) => l.level <= d.level)
      .flatMap((l) => l.features),
    ...(sub?.data.levels
      .filter((l) => l.level <= d.level)
      .flatMap((l) => l.features) ?? []),
  ];
  const seen = new Set<string>();
  const out: Feature[] = [];
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (seen.has(id)) continue;
    seen.add(id);
    const f = data.features.find((f) => f.id === id);
    if (!f) continue;
    out.push(f);
    for (const e of f.effects.filter(
      (e) => e.type === 'choice' && e.grants === 'trait',
    ))
      ids.push(
        ...selected2014(d, f.id + ':' + e.id).filter(
          (id) => (e.from ?? []).includes(id) && prerequisite2014(d, id),
        ),
      );
  }
  return out;
}
/** Identificadores das características que vêm da subclasse escolhida (as demais são da classe). */
export function subclassFeatureIds2014(d: CharacterDraft): string[] {
  if (ehMulticlasse(d)) return visoes(d).flatMap(subclassFeatureIds2014);
  const c = class2014(d),
    sub = data.subclasses.find(
      (s) => shortId(s.id) === selected2014(d, 'subclass')[0] && s.parent === c.id,
    );
  return sub?.data.levels.filter((l) => l.level <= d.level).flatMap((l) => l.features) ?? [];
}
export type EscolhaDeBeneficio = { quantidade: number; magia: boolean; de: string[] };
export type NivelDeBeneficios = { nivel: number; itens: { id: string; escolhas: EscolhaDeBeneficio[] }[]; magias: string[] };
const escolhasDaCaracteristica = (id: string): EscolhaDeBeneficio[] => (data.features.find((f) => f.id === id)?.effects ?? [])
  .filter((e) => e.type === 'choice').map((e) => ({ quantidade: e.choose ?? 1, magia: e.grants === 'spell', de: e.grants === 'spell' ? [] : (e.from ?? []) }));
function niveisDeBeneficio(levels: { level: number; features: string[] }[], magias: { spell: string; classLevel: number }[] = []): NivelDeBeneficios[] {
  const niveis = [...new Set([...levels.filter((l) => l.features.length).map((l) => l.level), ...magias.map((m) => m.classLevel)])].sort((a, b) => a - b);
  return niveis.map((nivel) => ({ nivel,
    itens: levels.filter((l) => l.level === nivel).flatMap((l) => l.features).filter((id) => data.features.some((f) => f.id === id)).map((id) => ({ id, escolhas: escolhasDaCaracteristica(id) })),
    magias: magias.filter((m) => m.classLevel === nivel).map((m) => shortId(m.spell)) }));
}
/** Só para mostrar o que vem: quem concede é `features2014`. */
export const progressaoDaClasse2014 = (classId: string) => niveisDeBeneficio(data.classes.find((c) => shortId(c.id) === classId)?.data.levels ?? []);
export function progressaoDaSubclasse2014(d: CharacterDraft, id: string): { niveis: NivelDeBeneficios[]; expandidas: string[] } | null {
  registrarSubclassesProprias(d, nivelDaSubclasse2014);
  const sub = data.subclasses.find((s) => shortId(s.id) === id);
  return sub ? { niveis: niveisDeBeneficio(sub.data.levels, sub.data.spells), expandidas: (sub.data.expanded ?? []).map(shortId) } : null;
}
const allSkills = [
  'acrobatics',
  'animal-handling',
  'arcana',
  'athletics',
  'deception',
  'history',
  'insight',
  'intimidation',
  'investigation',
  'medicine',
  'nature',
  'perception',
  'performance',
  'persuasion',
  'religion',
  'sleight-of-hand',
  'stealth',
  'survival',
];
const languages = [
  'common',
  'dwarvish',
  'elvish',
  'giant',
  'gnomish',
  'goblin',
  'halfling',
  'orc',
  'abyssal',
  'celestial',
  'draconic',
  'deep-speech',
  'infernal',
  'primordial',
  'sylvan',
  'undercommon',
];
/** Perícias que a própria raça concede (para a regra de não repetir). */
const raceSkills = (base: string) => [...(base === 'half-orc' ? ['intimidation'] : []), ...(base === 'elf' ? ['perception'] : [])];
/** Ferramentas que a classe e a raça já dão, sem escolha. */
function ferramentasFixas2014(d: CharacterDraft): string[] {
  const daClasse = [...class2014(d).effects, ...features2014(d).flatMap((f) => f.effects)]
    .filter((e) => e.type === 'proficiency' && e.category === 'tool')
    .map((e) => e.target!);
  return d.raceId === 'rock-gnome' ? [...daClasse, 'tinkers-tools'] : daClasse;
}
/** Perícias que uma classe tomada depois da primeira deixa escolher (bardo, patrulheiro e ladino). */
function periciaAoEntrar(classId: string): Choice2014[] {
  if (!proficienciasAoEntrar(classId, false).pericias) return [];
  const c = data.classes.find((x) => shortId(x.id) === classId)!;
  const de = classId === 'bard' ? allSkills : (c.effects.find((e) => e.type === 'choice' && e.from?.[0]?.startsWith('skill:'))?.from ?? []).map((x) => x.replace(/^skill:/, ''));
  return [{ id: prefixoDaClasse(classId) + 'pericia', name: 'Perícia da multiclasse (' + label2014(classId) + ')', count: 1, kind: 'skill', options: de.map((id) => ({ id, name: label2014(id) })) }];
}
export function choices2014(d: CharacterDraft): Choice2014[] {
  let calculado: ContextoDeTalento | undefined;
  const contexto = () => (calculado ??= contextoDeTalento(d));   // só quando algum talento tem pré-requisito a conferir
  if (ehMulticlasse(d)) {
    const [primeira, ...outras] = visoes(d);
    const out = choices2014(primeira);
    for (const v of outras) {
      const dela = choices2014(v)
        .filter((c) => escolhaGenerica(c.id) || c.id.startsWith(v.classId + '-asi-') || c.id.startsWith('srd51:feature/'))
        .map((c) => ({ ...c, id: escolhaGenerica(c.id) ? prefixoDaClasse(v.classId) + c.id : c.id, name: c.name + ' (' + label2014(v.classId) + ')' }));
      out.push(...[...periciaAoEntrar(v.classId), ...dela].filter((c) => !out.some((x) => x.id === c.id)));
    }
    return out;
  }
  const c = class2014(d),
    level = c.data.levels[d.level - 1];
  const { race } = race2014(d);
  const out: Choice2014[] = [];
  const add = (
    id: string,
    name: string,
    count: number,
    kind: Choice2014['kind'],
    ids: string[],
  ) => {
    if (count > 0)
      out.push({
        id,
        name,
        count,
        kind,
        options: ids
          .filter((id) => kind !== 'feature' || prerequisite2014(d, id))
          .map((id) => ({
            id,
            name:
              kind === 'spell'
                ? (data.spells.find((s) => s.id === id)?.name ?? id)
                : label2014(id),
          })),
      });
  };
  for (const e of c.effects.filter((e) => e.type === 'choice'))
    add(
      e.id!,
      'Proficiências de ' + label2014(c.id),
      e.choose!,
      e.from?.[0]?.startsWith('skill:') ? 'skill' : 'proficiency',
      (e.from ?? []).map((x) => x.replace(/^skill:/, '')),
    );
  const subs = subclassesDisponiveis2014(d, d.classId);
  if (subs.length && d.level >= subs[0].data.levels[0].level)
    add('subclass', 'Subclasse', 1, 'feature', subs.map((s) => shortId(s.id)));
  for (const a of coreClassAsiAdvancements(shortId(c.id) as CoreClass))
    if (a.level <= d.level)
      for (const ch of a.choices ?? []) {
        add(
          ch.id,
          'Melhoria de atributo — nível ' + a.level,
          ch.count,
          'feature',
          ch.options.map((o) => o.id),
        );
        // a mesma melhoria pode virar um talento (exclusivo: uma só opção); só os disponíveis, mais o que já foi escolhido
        const escolha = out.find((x) => x.id === ch.id), feitos = selected2014(d, ch.id);
        if (escolha && !avaliandoTalentos) escolha.options.push(...IDS_DE_TALENTO.filter((t) => feitos.includes(t) || motivosDoTalento2014(d, t, ch.id, contexto).length === 0).map((t) => ({ id: t, name: TALENTOS_2014[t][0] })));
      }
  for (const f of talentosComBonus2014(d))
    out.push({ id: f.escolha + '-talento-atributo', name: 'Aumento de atributo — ' + TALENTOS_2014[f.talento][0], count: 1, kind: 'ability', options: (BONUS_DE_TALENTO[f.talento] ?? []).map((a) => ({ id: a, name: rotuloAtributo(a) })) });
  for (const f of features2014(d))
    for (const e of f.effects.filter((e) => e.type === 'choice')) {
      const kind: Choice2014['kind'] =
        e.grants === 'spell'
          ? 'spell'
          : e.grants === 'expertise'
            ? 'expertise'
            : e.grants === 'proficiency'
              ? 'skill'
              : (e.grants as string) === 'language'
                ? 'language'
                : 'feature';
      let ids = e.from ?? [];
      if (kind === 'expertise' && d.classId === 'rogue')
        ids = [...new Set([...ids, 'thieves-tools'])];
      if (kind === 'skill') ids = ids.map((x) => x.replace(/^skill:/, ''));
      if (kind === 'language' && !ids.length) ids = languages;
      if (kind === 'spell')
        ids = spells2014
          .filter(
            (s) =>
              (e.spellLevel === undefined || s.level === e.spellLevel) &&
              (e.spellUpTo === undefined || s.level <= e.spellUpTo) &&
              (!e.spellClass || s.classes.includes(shortId(e.spellClass))) &&
              (!e.ritual || s.ritual) &&
              (!['spell-mastery', 'signature-spell'].includes(shortId(f.id)) ||
                knownSpellIds2014(d).includes(s.id)),
          )
          .map((s) => s.id);
      const n =
        shortId(f.id) === 'eldritch-invocations'
          ? Number(level.classSpecific?.invocationsKnown ?? e.choose)
          : shortId(f.id) === 'metamagic-1'
            ? Number(level.classSpecific?.metamagicKnown ?? e.choose)
            : e.choose!;
      add(f.id + ':' + e.id, label2014(f.id), n, kind, ids);
    }
  const atributosRaciais = escolhaDeAtributosRaciais2014(d.raceId);
  if (atributosRaciais) {
    add(
      'racial-abilities',
      d.raceId === 'half-elf' ? 'Versatilidade de atributos (exceto Carisma)' : 'Dois atributos diferentes (+1 em cada)',
      atributosRaciais.quantidade,
      'ability',
      atributosRaciais.atributos,
    );
    add('racial-skills', d.raceId === 'half-elf' ? 'Versatilidade em perícias' : 'Perícia da raça', d.raceId === 'half-elf' ? 2 : 1, 'skill', allSkills);
  }
  if (d.raceId === 'fairy') {
    const todos: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
    add('racial-ability-mode', 'Bônus de atributo da raça', 1, 'feature', ['two-and-one', 'one-each']);
    const modo = selected2014(d, 'racial-ability-mode')[0];
    if (modo === 'two-and-one') {
      add('racial-ability-major', 'Atributo que recebe +2', 1, 'ability', todos);
      add('racial-abilities', 'Atributo que recebe +1', 1, 'ability', todos.filter((a) => a !== selected2014(d, 'racial-ability-major')[0]));
    }
    if (modo === 'one-each') add('racial-abilities', 'Três atributos diferentes (+1 em cada)', 3, 'ability', todos);
    add('racial-spell-ability', 'Atributo de conjuração da magia das fadas', 1, 'feature', ['int', 'wis', 'cha']);
    out[out.length - 1].options = [{ id: 'int', name: 'Inteligência' }, { id: 'wis', name: 'Sabedoria' }, { id: 'cha', name: 'Carisma' }];
  }
  if (d.raceId === 'variant-human') add('racial-feat', 'Talento', 1, 'feature', IDS_DE_TALENTO);
  const extra =
    race.index === 'human' ? 1 : (race.language_options?.choose ?? 0);
  if (extra)
    add(
      'racial-languages',
      'Idiomas da raça',
      extra,
      'language',
      languages.filter((x) => !race.languages.some((l) => l.index === x)),
    );
  if (d.raceId === 'high-elf') {
    add(
      'racial-cantrip',
      'Truque de Mago (Inteligência)',
      1,
      'spell',
      spells2014
        .filter((s) => s.level === 0 && s.classes.includes('wizard'))
        .map((s) => s.id),
    );
    add(
      'elf-language',
      'Idioma adicional',
      1,
      'language',
      languages.filter((x) => !race.languages.some((l) => l.index === x)),
    );
  }
  if (d.classId === 'ranger') {
    add(
      'favored-enemy',
      'Inimigos favoritos',
      Number(level.classSpecific?.favoredEnemies ?? 1),
      'feature',
      [
        'aberrations',
        'beasts',
        'celestials',
        'constructs',
        'dragons',
        'elementals',
        'fey',
        'fiends',
        'giants',
        'monstrosities',
        'oozes',
        'plants',
        'undead',
        'two-humanoids',
      ],
    );
    add(
      'favored-terrain',
      'Terrenos favoritos',
      Number(level.classSpecific?.favoredTerrain ?? 1),
      'feature',
      [
        'arctic',
        'coast',
        'desert',
        'forest',
        'grassland',
        'mountain',
        'swamp',
        'underdark',
      ],
    );
  }
  if (
    d.classId === 'ranger' &&
    selected2014(d, 'favored-enemy').includes('two-humanoids')
  )
    add(
      'humanoid-types',
      'Duas raças humanoides como inimigas favoritas',
      2,
      'feature',
      [
        'gnolls',
        'goblinoids',
        'orcs',
        'elves',
        'dwarves',
        'gnomes',
        'humans',
        'halflings',
        'kobolds',
        'lizardfolk',
        'sahuagin',
        'troglodytes',
      ],
    );
  if (race.index === 'dwarf')
    add('dwarf-tool', 'Ferramenta dos anões', 1, 'proficiency', [
      'tool:smiths-tools',
      'tool:brewers-supplies',
      'tool:masons-tools',
    ]);
  if (race.index === 'dragonborn')
    add('dragon-ancestry', 'Ancestral dracônico', 1, 'feature', [
      'black',
      'blue',
      'brass',
      'bronze',
      'copper',
      'gold',
      'green',
      'red',
      'silver',
      'white',
    ]);
  const origem = origem2014(d.backgroundId);
  if (origem?.idiomas)
    add(
      'background-languages',
      'Idiomas da origem',
      origem.idiomas,
      'language',
      languages.filter((x) => !race.languages.some((l) => l.index === x)),
    );
  if (origem?.escolhaFerramenta)
    add(
      'background-tool',
      ROTULO_CATEGORIA[origem.escolhaFerramenta] + ' da origem',
      1,
      'proficiency',
      ferramentasDaCategoria(origem.escolhaFerramenta).map((id) => 'tool:' + id),
    );
  // 2014: uma perícia que a raça já dá não se repete; a origem dá então outra à escolha
  const repetidas = (origem?.pericias ?? []).filter((p) => raceSkills(race.index).includes(p));
  if (repetidas.length)
    add(
      'background-replacement-skill',
      'Perícia no lugar da repetida pela origem',
      repetidas.length,
      'skill',
      allSkills.filter((s) => !origem!.pericias.includes(s) && !raceSkills(race.index).includes(s)),
    );
  // mesma regra para ferramenta: a que classe ou raça já dão é trocada por outra do mesmo tipo
  const fixas = ferramentasFixas2014(d);
  const ferramentasRepetidas = (origem?.ferramentas ?? []).filter((f) => fixas.includes(f));
  if (ferramentasRepetidas.length)
    add(
      'background-replacement-tool',
      'Ferramenta no lugar da repetida pela origem',
      ferramentasRepetidas.length,
      'proficiency',
      Object.entries(data.itemCategories)
        .filter(([, v]) => v.category === 'tools')
        .map(([id]) => shortId(id))
        .filter((id) => !fixas.includes(id) && !origem!.ferramentas.includes(id))
        .map((id) => 'tool:' + id),
    );
  if (d.backgroundId === 'custom') {
    add('background-skills', 'Perícias da origem', 2, 'skill', allSkills);
    add(
      'background-training',
      'Idiomas e ferramentas da origem personalizada',
      2,
      'proficiency',
      [
        ...languages.map((id) => 'language:' + id),
        ...Object.entries(data.itemCategories)
          .filter(([, v]) => v.category === 'tools')
          .map(([id]) => 'tool:' + shortId(id)),
      ],
    );
  }
  const slots = level.spellSlots ?? [],
    max = slots.reduce((n, count, i) => (count > 0 ? i + 1 : n), 0);
  if (level.cantripsKnown)
    add(
      'cantrips',
      'Truques da classe',
      level.cantripsKnown,
      'spell',
      spells2014
        .filter((s) => s.level === 0 && s.classes.includes(c.data.spellcasting?.lista ?? d.classId))
        .map((s) => s.id),
    );
  if (c.data.spellcasting && d.level >= c.data.spellcasting.startsAtLevel) {
    const mode = c.data.spellcasting.preparation.type;
    const secrets = features2014(d)
      .filter((f) => /^magical-secrets-[123]$/.test(shortId(f.id)))
      .reduce(
        (n, f) =>
          n +
          f.effects
            .filter((e) => e.type === 'choice')
            .reduce((a, e) => a + (e.choose ?? 0), 0),
        0,
      );
    const known =
      level.spellsKnown !== undefined
        ? level.spellsKnown - secrets
        : mode === 'spellbook'
          ? 6
          : 0;
    const sub = data.subclasses.find(
      (s) =>
        s.parent === c.id && shortId(s.id) === selected2014(d, 'subclass')[0],
    );
    const expanded = sub?.data.expanded?.map(shortId) ?? [];
    const pool = spells2014
      .filter(
        (s) =>
          s.level > 0 &&
          s.level <= max &&
          (s.classes.includes(c.data.spellcasting?.lista ?? d.classId) || expanded.includes(s.id)) &&
          !automaticSpells2014(d, false).some((a) => a.id === s.id),
      )
      .map((s) => s.id);
    if (known)
      add(
        'spells-known',
        mode === 'spellbook'
          ? 'Grimório — seis magias iniciais (nível 1)'
          : conjuraUmTerco2014(d)
          ? d.classId === 'fighter' ? 'Magias conhecidas (abjuração ou evocação; livres no 3º, 8º, 14º e 20º)' : 'Magias conhecidas (encantamento ou ilusão; livres no 3º, 8º, 14º e 20º)'
          : 'Magias conhecidas',
        known,
        'spell',
        mode === 'spellbook'
          ? pool.filter(
              (id) => spells2014.find((s) => s.id === id)?.level === 1,
            )
          : pool,
      );
    if (mode === 'spellbook')
      for (let n = 2; n <= d.level; n++) {
        const maxAtLevel = (c.data.levels[n - 1].spellSlots ?? []).reduce(
          (v, count, i) => (count ? i + 1 : v),
          0,
        );
        add(
          'spellbook-level-' + n,
          'Grimório — duas magias do nível ' + n,
          2,
          'spell',
          pool.filter(
            (id) => spells2014.find((s) => s.id === id)!.level <= maxAtLevel,
          ),
        );
      }
    if (['prepared', 'spellbook'].includes(mode)) {
      const score = effectiveAbilities2014(d)[c.data.spellcasting.ability];
      const mod = modifier(score);
      const prep = Math.max(
        1,
        mod +
          (['paladin'].includes(d.classId) ? Math.floor(d.level / 2) : d.level),
      );
      add(
        'spells-prepared',
        'Magias preparadas',
        prep,
        'spell',
        mode === 'spellbook'
          ? pool.filter((id) => knownSpellIds2014(d).includes(id))
          : pool,
      );
    }
  }
  return out;
}
function grantsForChoice(ch: Choice2014, id: string): Grant[] {
  const source = ch.id;
  if (id === 'none') return [];
  return ch.kind === 'proficiency' && id.startsWith('language:')
    ? [{ type: 'language', language: id.slice(9), source }]
    : ch.kind === 'skill'
      ? [{ type: 'skill', skill: id, source }]
      : ch.kind === 'language'
        ? [{ type: 'language', language: id, source }]
        : ch.kind === 'ability'
          ? [{ type: 'ability', ability: id as Ability, amount: BONUS_ESCOLHIDOS.find(([c]) => c === ch.id)?.[1] ?? 1, source }]
          : ch.kind === 'spell' || ch.kind === 'expertise'
            ? []
            : [{ type: 'feature', feature: id, source }];
}
/** Linha de progressão do personagem: o nível N usa o dado e as características da classe em que ele foi ganho. */
function niveisDoCatalogo(d: CharacterDraft) {
  const ordem = classesPorNivel(d), contagem: Record<string, number> = {};
  return Array.from({ length: 20 }, (_, i) => {
    const classId = ordem[i] ?? d.classId, classe = data.classes.find((x) => shortId(x.id) === classId)!;
    const naClasse = (contagem[classId] = (contagem[classId] ?? 0) + 1);
    // além do nível atual, uma classe única mantém a tabela inteira; na multiclasse não há o que conceder
    return { level: i + 1, classe, naClasse, l: i < d.level || !ehMulticlasse(d) ? classe.data.levels[naClasse - 1] : undefined };
  });
}
const subclasseDe = (d: CharacterDraft, classId: string) => selected2014(d, classId === d.classId ? 'subclass' : prefixoDaClasse(classId) + 'subclass')[0];
const espacosDaClasse = (d: CharacterDraft): Grant[] => (class2014(d).data.levels[d.level - 1].spellSlots ?? []).flatMap((uses, i) =>
  uses > 0 ? [{ type: 'resource' as const, resource: 'spell-slot-' + (i + 1), uses, source: class2014(d).id }] : []);
/** Usos de cada característica com limite, da classe de uma ficha de classe única. */
function recursosDaClasse(d: CharacterDraft): Grant[] {
  const c = class2014(d), features = features2014(d), raceGrants: Grant[] = [];
  if (d.classId === 'fighter')
    raceGrants.push({
      type: 'resource',
      resource: 'second-wind',
      uses: 1,
      source: c.id,
    });
  if (d.classId === 'druid' && d.level >= 2)
    raceGrants.push({
      type: 'resource',
      resource: 'wild-shape',
      uses: d.level === 20 ? null : 2,
      source: c.id,
    });
  if (d.classId === 'paladin')
    raceGrants.push({
      type: 'resource',
      resource: 'divine-sense',
      uses: Math.max(0, 1 + modifier(effectiveAbilities2014(d).cha)),
      source: c.id,
    });
  if (d.classId === 'paladin' && d.level >= 3)
    raceGrants.push({
      type: 'resource',
      resource: 'channel-divinity',
      uses: 1,
      source: c.id,
    });
  if (d.classId === 'paladin')
    raceGrants.push({
      type: 'resource',
      resource: 'lay-on-hands',
      uses: 5 * d.level,
      source: c.id,
    });
  if (d.classId === 'bard')
    raceGrants.push({
      type: 'resource',
      resource: 'bardic-inspiration',
      uses: Math.max(1, modifier(effectiveAbilities2014(d).cha)),
      source: c.id,
    });
  for (const id of [
    'arcane-recovery',
    'natural-recovery',
    'divine-intervention',
    'wholeness-of-body',
    'cleansing-touch',
    'stroke-of-luck',
    'dark-ones-own-luck',
    'hurl-through-hell',
  ])
    if (features.some((f) => shortId(f.id) === id))
      raceGrants.push({
        type: 'resource',
        resource: id,
        uses:
          id === 'cleansing-touch'
            ? Math.max(1, modifier(effectiveAbilities2014(d).cha))
            : 1,
        source: c.id,
      });
  for (const recurso of ['wrath-of-the-storm', 'warding-flare', 'war-priest']) if (features.some((f) => shortId(f.id) === recurso))
    raceGrants.push({ type: 'resource', resource: recurso, uses: Math.max(1, modifier(effectiveAbilities2014(d).wis)), source: c.id });
  // reservas próprias de subclasse (dados de superioridade, presságio...)
  for (const f of features) for (const e of f.effects) if (e.type === 'pool') {
    let uses = (e as unknown as { steps: [number, number][] }).steps.filter(([n]) => d.level >= n).at(-1)?.[1];
    // Proteção Arcana: PV da barreira = 2 × nível de mago + modificador de Inteligência (mínimo 1)
    if (uses && e.id === 'arcane-ward') uses = Math.max(1, 2 * d.level + modifier(effectiveAbilities2014(d).int));
    if (uses) raceGrants.push({ type: 'resource', resource: e.id!, uses, source: c.id });
  }
  const specific = c.data.levels[d.level - 1].classSpecific ?? {};
  for (const key of [
    'rageCount',
    'channelDivinityCharges',
    'actionSurges',
    'indomitableUses',
    'kiPoints',
    'sorceryPoints',
  ])
    if (typeof specific[key] === 'number' && (specific[key] as number) > 0)
      raceGrants.push({
        type: 'resource',
        resource: key,
        uses:
          key === 'rageCount' && d.level === 20
            ? null
            : (specific[key] as number),
        source: c.id,
      });
  return raceGrants;
}
/** Recursos de quem tem duas ou mais classes: cada uma pelo próprio nível; usos iguais não se somam (vale o maior). */
function recursosDaMulticlasse(d: CharacterDraft): Grant[] {
  const usos = new Map<string, Extract<Grant, { type: 'resource' }>>();
  for (const g of visoes(d).flatMap(recursosDaClasse)) {
    if (g.type !== 'resource') continue;
    const antes = usos.get(g.resource);
    if (!antes || g.uses === null || (antes.uses !== null && g.uses > antes.uses)) usos.set(g.resource, g);
  }
  // Canalizar Divindade de clérigo e paladino é o mesmo recurso
  if (usos.has('channelDivinityCharges')) usos.delete('channel-divinity');
  const espacos: Grant[] = spellSlots2014(d).flatMap((uses, i) => (uses > 0 ? [{ type: 'resource' as const, resource: 'spell-slot-' + (i + 1), uses, source: 'multiclasse' }] : []));
  const pacto = magiaDePacto(nivelNaClasse(d, 'warlock'));
  if (pacto) espacos.push({ type: 'resource', resource: 'spell-slot-pacto-' + pacto.circulo, uses: pacto.espacos, source: 'pacto' });
  return [...espacos, ...usos.values()];
}
export function catalog2014(d: CharacterDraft): CharacterCatalog {
  const { race } = race2014(d),
    features = features2014(d),
    choices = choices2014(d);
  const raceGrants: Grant[] = bonusRaciais(d).map((b) => ({
    type: 'ability',
    ability: b.ability_score.index,
    amount: b.bonus,
    source: d.raceId,
  }));
  raceGrants.push(
    ...race.languages.map((l) => ({
      type: 'language' as const,
      language: l.index,
      source: d.raceId,
    })),
  );
  if (d.raceId === 'hill-dwarf')
    raceGrants.push({ type: 'hp-per-level', amount: 1, source: d.raceId });
  if (race.index === 'half-orc')
    raceGrants.push({ type: 'skill', skill: 'intimidation', source: d.raceId });
  if (race.index === 'elf')
    raceGrants.push({ type: 'skill', skill: 'perception', source: d.raceId });

  if (race.index === 'dragonborn')
    raceGrants.push({
      type: 'resource',
      resource: 'breath-weapon',
      uses: 1,
      source: d.raceId,
    });
  if (temTalento2014(d, 'feat-tough'))
    raceGrants.push({ type: 'hp-per-level', amount: 2, source: 'feat-tough' });
  if (race.index === 'half-orc')
    raceGrants.push({ type: 'resource', resource: 'relentless-endurance', uses: 1, source: d.raceId });
  if (d.raceId === 'drow')
    for (const [nivel, resource] of [[3, 'drow-faerie-fire'], [5, 'drow-darkness']] as const)
      if (d.level >= nivel) raceGrants.push({ type: 'resource', resource, uses: 1, source: d.raceId });
  if (d.raceId === 'fairy')
    for (const [nivel, resource] of [[3, 'fairy-faerie-fire'], [5, 'fairy-enlarge']] as const)
      if (d.level >= nivel) raceGrants.push({ type: 'resource', resource, uses: 1, source: d.raceId });
  if (race.index === 'tiefling' && d.level >= 3)
    raceGrants.push({
      type: 'resource',
      resource: 'infernal-rebuke',
      uses: 1,
      source: d.raceId,
    });
  if (race.index === 'tiefling' && d.level >= 5)
    raceGrants.push({
      type: 'resource',
      resource: 'infernal-darkness',
      uses: 1,
      source: d.raceId,
    });
  // Resiliência Dracônica: +1 PV por nível de FEITICEIRO.
  const draconico = subclasseDe(d, 'sorcerer') === 'draconic' ? nivelNaClasse(d, 'sorcerer') : 0;
  if (draconico && !ehMulticlasse(d))
    raceGrants.push({
      type: 'hp-per-level',
      amount: 1,
      source: 'draconic-resilience',
    });
  const asi = niveisPorClasse(d).flatMap((x) => coreClassAsiAdvancements(x.classId as CoreClass));
  const sourceChoices = choices.map((ch) => ({
    id: ch.id,
    count: ch.count,
    options: ch.options.map((o) => ({
      id: o.id,
      grants:
        asi
          .flatMap((a) => a.choices ?? [])
          .find((c) => c.id === ch.id)
          ?.options.find((x) => x.id === o.id)?.grants ??
        grantsForChoice(ch, o.id),
    })),
  }));
  raceGrants.push(
    ...features.map((f) => ({
      type: 'feature' as const,
      feature: f.id,
      source: f.id,
    })),
  );
  raceGrants.push({
    type: 'resource',
    resource: 'hit-dice',
    uses: d.level,
    source: 'character-level',
  });
  raceGrants.push(...(ehMulticlasse(d) ? recursosDaMulticlasse(d) : [...espacosDaClasse(d), ...recursosDaClasse(d)]));
  return {
    version: VERSION_2014,
    races: {
      [d.raceId]: { id: d.raceId, grants: raceGrants, choices: sourceChoices },
    },
    backgrounds: {
      [d.backgroundId]: {
        id: d.backgroundId,
        grants: (origem2014(d.backgroundId)?.pericias ?? []).map((skill) => ({ type: 'skill' as const, skill, source: d.backgroundId })),
      },
    },
    classes: {
      [d.classId]: {
        id: d.classId,
        ...(ehMulticlasse(d) ? { dadosMistos: true } : {}),
        levels: niveisDoCatalogo(d).map(({ level, classe, naClasse, l }) => ({
          level,
          hitDie: classe.data.hitDie,
          grants: (l?.features ?? []).flatMap((id) => [
            {
              type: 'feature' as const,
              feature: id,
              source: classe.id + '-' + naClasse,
            },
            ...(data.features.find((f) => f.id === id)?.effects ?? [])
              .filter((e) => e.type === 'abilityBonus')
              .map((e) => ({
                type: 'ability' as const,
                ability: e.ability!,
                amount: e.value!,
                max: e.max,
                source: id,
              })),
          ]),
        })),
      },
    },
  };
}
export function sheet2014(d: CharacterDraft): CharacterSheet {
  if (!Number.isInteger(d.level) || d.level < 1 || d.level > 20)
    throw Error('Nível inválido.');
  const choices = choices2014(d);
  const valid = new Set(choices.map((c) => c.id));
  const prepared = {
    ...d,
    name: d.name.trim() || 'Sem nome',
    decisions: d.decisions.filter((x) => valid.has(x.id)),
  };
  if (!origem2014(d.backgroundId))
    throw Error('Origem desconhecida.');
  // Avaliar atributos/níveis também exige simulações sem uma escolha. Os PV salvos
  // não podem invalidar esse cálculo provisório (ex.: remover ASI de Constituição).
  if (!Number.isSafeInteger(d.currentHp) || d.currentHp < 0) throw Error('Invalid hit points');
  const sheet = createCharacterSheet({ ...prepared, currentHp: 0 }, catalog2014(d));
  sheet.currentHp = Math.min(d.currentHp, sheet.maxHp);
  sheet.draft = sheet.currentHp === d.currentHp ? d : { ...d, currentHp: sheet.currentHp };
  // Proteção Arcana só existe depois de criada (ao conjurar abjuração); sem ela, a barreira vale 0 PV
  const barreira = sheet.resources['arcane-ward'];
  if (barreira && barreira.maximum !== null && (d.play as Record<string, unknown> | undefined)?.protecao !== true) { barreira.spent = barreira.maximum; barreira.remaining = 0; }
  if (d.hpRolls)
    for (let level = 2; level <= d.level; level++)
      if (
        selected2014(d, 'hp-roll-confirmed-' + level)[0] !==
        String(d.hpRolls[level - 2])
      )
        sheet.pending.push('hp-roll-confirmed-' + level);
  if (
    d.backgroundId === 'custom' &&
    (!selected2014(d, 'background-feature')[0]?.trim() ||
      selected2014(d, 'background-feature')[0].length > 500)
  )
    sheet.pending.push('background-feature');
  const trained = new Set<string>(origem2014(d.backgroundId)?.pericias ?? []);
  if (d.raceId === 'half-orc') trained.add('intimidation');
  if (race2014(d).race.index === 'elf') trained.add('perception');
  const acquiredProficiencies = new Set(
    class2014(d)
      .effects.filter((e) => e.type === 'proficiency')
      .map((e) => e.category + ':' + e.target),
  );
  if (d.raceId === 'rock-gnome')
    acquiredProficiencies.add('tool:tinkers-tools');
  const expertise = new Set<string>();
  const selectedFeatures = new Set<string>();
  const knownLanguages = new Set(
    race2014(d).race.languages.map((l) => l.index),
  );
  for (const ch of choices) {
    for (const id of selected2014(d, ch.id)) {
      if (ch.kind === 'feature' && id.startsWith('srd51:feature/')) {
        if (selectedFeatures.has(id))
          sheet.pending.push('duplicate-feature:' + ch.id);
        selectedFeatures.add(id);
      }
      if (
        ch.kind === 'language' ||
        (ch.kind === 'proficiency' && id.startsWith('language:'))
      ) {
        const language = id.replace(/^language:/, '');
        if (knownLanguages.has(language))
          sheet.pending.push('duplicate-language:' + ch.id);
        knownLanguages.add(language);
      } else if (ch.kind === 'proficiency') {
        if (acquiredProficiencies.has(id))
          sheet.pending.push('duplicate-proficiency:' + ch.id);
        acquiredProficiencies.add(id);
      }
      if (ch.kind === 'skill') {
        // Bênçãos do Conhecimento pode recair sobre perícia já treinada: o bônus dela passa a ser dobrado
        if (trained.has(id) && !ch.id.includes('blessings-of-knowledge')) sheet.pending.push('duplicate-skill:' + ch.id);
        trained.add(id);
      }
      if (ch.kind === 'expertise') {
        if (
          (!sheet.skills.includes(id) &&
            !(id.includes('thieves-tools') && nivelNaClasse(d, 'rogue') > 0)) ||
          expertise.has(id)
        )
          sheet.pending.push('invalid-expertise:' + ch.id);
        expertise.add(id);
      }
    }
  }
  for (const ch of choices.filter(
    (c) => c.kind === 'spell' && semPrefixo(c.id) !== 'spells-prepared',
  ))
    for (const id of selected2014(d, ch.id)) {
      if (
        choices.some(
          (other) =>
            other.id !== ch.id &&
            other.kind === 'spell' &&
            other.id.startsWith('mc:') === ch.id.startsWith('mc:') &&
            semPrefixo(other.id) !== 'spells-prepared' &&
            !other.id.includes('spell-mastery') &&
            !other.id.includes('signature-spell') &&
            selected2014(d, other.id).includes(id),
        )
      )
        sheet.pending.push('duplicate-spell:' + ch.id);
    }
  // ASI choices are evaluated above as packages; keep their requirements visible here.
  for (const ch of choices) {
    const ids = selected2014(d, ch.id);
    if (
      ids.length !== ch.count ||
      new Set(ids).size !== ids.length ||
      ids.some((id) => !ch.options.some((o) => o.id === id))
    )
      if (!sheet.pending.includes(ch.id)) sheet.pending.push(ch.id);
  }
  return sheet;
}
/** O que raça, classe e origem dão sem escolha prevalece: a escolha que passou a repetir uma dessas proficiências volta a ficar
 * pendente, para ser refeita com outra do mesmo tipo (SRD 2014). Só altera escolhas repetidas. */
export function semRepetidas2014(d: CharacterDraft): CharacterDraft {
  if (!modern2014(d)) return d;
  const { race } = race2014(d), origem = origem2014(d.backgroundId);
  const pericias = new Set([...(origem?.pericias ?? []), ...raceSkills(race.index)]);
  const idiomas = new Set(race.languages.map((l) => l.index));
  const ferramentas = new Set([...(origem?.ferramentas ?? []), ...ferramentasFixas2014(d)].map((f) => 'tool:' + f));
  const tipos = new Map(choices2014(d).map((c) => [c.id, c.kind]));
  let mudou = false;
  const decisions = d.decisions.map((decisao) => {
    const tipo = tipos.get(decisao.id);
    const optionIds = decisao.optionIds.filter((id) =>
      tipo === 'skill' ? !pericias.has(id)
        : tipo === 'language' ? !idiomas.has(id)
        : tipo === 'proficiency' ? !ferramentas.has(id) && !(id.startsWith('language:') && idiomas.has(id.slice(9)))
        : true);
    if (optionIds.length === decisao.optionIds.length) return decisao;
    mudou = true;
    return { ...decisao, optionIds };
  });
  return mudou ? { ...d, decisions } : d;
}
export function change2014(
  d: CharacterDraft,
  patch: Partial<CharacterDraft>,
): CharacterDraft {
  let next = { ...d, ...patch };
  if (['raceId', 'classId', 'backgroundId'].some((k) => k in patch)) next = semRepetidas2014(next);
  const max = sheet2014({ ...next, currentHp: 0 }).maxHp;
  return { ...next, currentHp: Math.min(d.currentHp, max) };
}
export function activate2014(d: CharacterDraft): CharacterDraft {
  if (modern2014(d)) return d;
  const { previousRulesDraft: _previous, ...original } = d;
  return change2014(d, {
    previousRulesDraft: structuredClone(original),
    catalogueVersion: VERSION_2014,
    classId: 'fighter',
    raceId: 'hill-dwarf',
    backgroundId: 'acolyte',
    decisions: (d.hpRolls ?? []).map((value, i) => ({
      id: 'hp-roll-confirmed-' + (i + 2),
      optionIds: [String(value)],
    })),
    spentResources: {},
  });
}
/** Nome e texto em português de uma característica racial (usados na ficha, no criador e na consulta de raças). */
export const nomeDoTraco2014 = (index: string) => traitPt[index]?.[0] ?? TRACOS_EXTRA[index]?.[0] ?? data.traits.find((x) => x.index === index)?.name ?? index;
export const textoDoTraco2014 = (index: string): string | undefined => textoEditorial('racas', 'traco:' + index) ?? traitPt[index]?.[1];
export function raceTraits2014(d: CharacterDraft) {
  const { race, sub } = race2014(d);
  return [...race.traits.filter((x) => !sub?.substitui?.includes(x.index)), ...(sub?.racial_traits ?? [])]
    .map((t) => data.traits.find((x) => x.index === t.index))
    .filter((t): t is (typeof data.traits)[number] => !!t)
    .map((t) => ({
      ...t,
      name: nomeDoTraco2014(t.index),
      desc: textoDoTraco2014(t.index) ? [textoDoTraco2014(t.index)!] : t.desc,
    }));
}
/** Proficiências ganhas ao tomar uma classe depois da primeira (sem salvaguardas). */
const AO_ENTRAR: Record<string, string> = { 'armadura leve': 'armor: light-armor', 'armadura média': 'armor: medium-armor', escudos: 'armor: shields', 'armas simples': 'weapon: simple-weapons', 'armas marciais': 'weapon: martial-weapons', 'espadas curtas': 'weapon: shortswords', 'ferramentas de ladrão': 'tool: thieves-tools' };
export function proficiency2014(d: CharacterDraft): string[] {
  if (ehMulticlasse(d)) {
    const [primeira, ...outras] = visoes(d);
    return [...new Set([...proficiency2014(primeira), ...outras.flatMap((v) => {
      const p = proficienciasAoEntrar(v.classId, false);
      return [...[...p.armaduras, ...p.armas, ...p.ferramentas].flatMap((x) => AO_ENTRAR[x] ?? []),
        ...features2014(v).flatMap((f) => f.effects).filter((e) => e.type === 'proficiency' && e.category !== 'save').map((e) => e.category + ': ' + e.target)];
    })])];
  }
  const chosen = choices2014(d)
    .filter((c) => c.kind === 'proficiency')
    .flatMap((c) => selected2014(d, c.id));
  chosen.push(...(origem2014(d.backgroundId)?.ferramentas ?? []).map((id) => 'tool:' + id));
  if (race2014(d).race.index === 'dwarf')
    chosen.push(
      'weapon: battleaxes',
      'weapon: handaxes',
      'weapon: light-hammers',
      'weapon: warhammers',
    );
  if (d.raceId === 'mountain-dwarf') chosen.push('armor: light-armor', 'armor: medium-armor');
  for (const t of talentosDoPersonagem2014(d).filter((x) => x.talento === 'feat-resilient')) chosen.push(...selected2014(d, t.escolha + '-talento-atributo').map((a) => 'save: ' + a));
  if (d.raceId === 'drow') chosen.push('weapon: rapiers', 'weapon: shortswords', 'weapon: hand-crossbows');
  if (d.raceId === 'high-elf' || d.raceId === 'wood-elf')
    chosen.push(
      'weapon: longswords',
      'weapon: shortswords',
      'weapon: shortbows',
      'weapon: longbows',
    );
  if (d.raceId === 'rock-gnome') chosen.push('tool:tinkers-tools');
  const effects = [
    ...class2014(d).effects,
    ...features2014(d).flatMap((f) => f.effects),
  ];
  return [
    ...new Set([
      ...chosen,
      ...effects
        .filter((e) => e.type === 'proficiency')
        .map((e) => e.category + ': ' + e.target),
    ]),
  ];
}
export function spellSlots2014(d: CharacterDraft) {
  if (ehMulticlasse(d)) {
    // Magia de Pacto fica à parte; a tabela compartilhada só vale com Conjuração em mais de uma classe
    const conjuradoras = visoes(d).filter((v) => { const s = class2014(v).data.spellcasting; return v.classId !== 'warlock' && !!s && v.level >= s.startsAtLevel; });
    if (conjuradoras.length > 1) return espacosDeMagia(niveisPorClasse(d), conjuradoras.filter(conjuraUmTerco2014).map((v) => v.classId)).compartilhados;
    return conjuradoras.length ? class2014(conjuradoras[0]).data.levels[conjuradoras[0].level - 1].spellSlots ?? [] : [];
  }
  return class2014(d).data.levels[d.level - 1].spellSlots ?? [];
}
export function equipment2014(d: CharacterDraft) {
  return class2014(d).data;
}
export function canonicalItem2014(id: string) {
  return data.itemIds[id];
}
export function equipmentCategory2014(category: string) {
  return Object.entries(data.itemCategories)
    .filter(([, v]) =>
      category === 'martial-weapons'
        ? v.weapon?.category === 'martial'
        : category === 'simple-weapons'
          ? v.weapon?.category === 'simple'
          : category === 'martial-melee-weapons'
            ? v.weapon?.category === 'martial' && v.weapon.kind === 'melee'
            : category === 'simple-melee-weapons'
              ? v.weapon?.category === 'simple' && v.weapon.kind === 'melee'
              : category === 'musical-instruments'
                ? v.tool?.category === 'musical-instrument'
                : v.gear?.category === category || v.category === category,
    )
    .map(([id]) => data.itemIds[id]);
}
export const featureDescription2014 = (id: string) =>
  (
    textoEditorial('habilidades', id) ??
    data.features.find((f) => f.id === id)?.descricao ??
    data.features.find((f) => f.id === id)?.desc ??
    ''
  )
    .replaceAll('\\n', '\n')
    .replace(/^#{1,6}\s*/gm, '')
    .replaceAll('**', '');
export function decisionsWithout2014(
  d: CharacterDraft,
  ids: string[],
): StableChoice[] {
  return d.decisions.filter((c) => !ids.includes(c.id));
}

export function effectiveAbilities2014(d: CharacterDraft, comTalentos = true) {
  const scores = { ...d.baseAbilities };
  for (const b of bonusRaciais(d))
    scores[b.ability_score.index] = Math.min(
      20,
      scores[b.ability_score.index] + b.bonus,
    );
  for (const [escolha, valor] of BONUS_ESCOLHIDOS)
    for (const id of selected2014(d, escolha))
      if (id in scores)
        scores[id as Ability] = Math.min(20, scores[id as Ability] + valor);
  for (const a of niveisParaAtributos(d).flatMap((x) => coreClassAsiAdvancements(x.classId as CoreClass).filter((a) => a.level <= x.level)))
    for (const ch of a.choices ?? [])
      for (const id of selected2014(d, ch.id))
        for (const g of ch.options.find((o) => o.id === id)?.grants ?? [])
          if (g.type === 'ability')
            scores[g.ability] = Math.min(
              g.max ?? 20,
              scores[g.ability] + g.amount,
            );
  for (const f of features2014(d))
    for (const e of f.effects)
      if (e.type === 'abilityBonus')
        scores[e.ability!] = Math.min(
          e.max ?? 20,
          scores[e.ability!] + e.value!,
        );
  if (comTalentos)
    for (const t of talentosComBonus2014(d))
      for (const a of selected2014(d, t.escolha + '-talento-atributo'))
        if (a in scores) scores[a as Ability] = Math.min(20, scores[a as Ability] + 1);
  return scores;
}
export function statistics2014(d: CharacterDraft) {
  const sheet = sheet2014(d),
    prof = 2 + Math.floor((d.level - 1) / 4),
    dex = modifier(sheet.abilities.dex);
  const equipped = d.inventory.flatMap(i => {
    const regras = i.equipped ? itemParaRegras(i) : undefined;
    return regras ? [{ ...regras, instanciaId: i.id }] : [];
  });
  // modificadores dos itens em uso; quem exige sintonização só vale sintonizado
  const doItem = (alvo: string) => d.inventory.reduce((s, i) => {
    if (!i.equipped || (exigeSintonia(i) && !i.attuned)) return s;
    return s + (srdItem(i.itemId)?.modificadores ?? []).filter((m) => m.alvo === alvo).reduce((x, m) => x + m.valor, 0);
  }, 0);
  const armors = equipped.filter(
      (i) => i.armadura && i.armadura.categoria !== 'shield',
    ),
    shield = equipped.some((i) => i.armadura?.categoria === 'shield');
  const bonusDoEscudo = Math.max(0, ...equipped.filter((i) => i.armadura?.categoria === 'shield').map((i) => i.bonusMagico ?? 0));
  let ac = 10 + dex;
  if (!armors.length) {
    if (nivelNaClasse(d, 'barbarian'))
      ac = Math.max(ac, 10 + dex + modifier(sheet.abilities.con));
    if (nivelNaClasse(d, 'monk') && !shield)
      ac = Math.max(ac, 10 + dex + modifier(sheet.abilities.wis));
    if (subclasseDe(d, 'sorcerer') === 'draconic' && nivelNaClasse(d, 'sorcerer'))
      ac = Math.max(ac, 13 + dex);
  } else {
    const a = armors[0].armadura!;
    ac = a.ca + (a.somaDes ? Math.min(dex, a.maxDes ?? dex) : 0) + (armors[0].bonusMagico ?? 0);
  }
  if (shield) ac += Math.max(...equipped.filter((i) => i.armadura?.categoria === 'shield').map((i) => i.armadura!.ca)) + bonusDoEscudo;
  ac += doItem('ac');
  if (
    armors.length &&
    features2014(d).some((f) => f.id.includes('fighting-style-defense'))
  )
    ac += 1;
  const abilities: Record<string, Ability> = {
    acrobatics: 'dex',
    'animal-handling': 'wis',
    arcana: 'int',
    athletics: 'str',
    deception: 'cha',
    history: 'int',
    insight: 'wis',
    intimidation: 'cha',
    investigation: 'int',
    medicine: 'wis',
    nature: 'int',
    perception: 'wis',
    performance: 'cha',
    persuasion: 'cha',
    religion: 'int',
    'sleight-of-hand': 'dex',
    stealth: 'dex',
    survival: 'wis',
  };
  const expertise = new Set(
    choices2014(d)
      .filter((c) => c.kind === 'expertise' || c.id.includes('blessings-of-knowledge:pericias'))
      .flatMap((c) => selected2014(d, c.id)),
  );
  const skills = Object.fromEntries(
    allSkills.map((id) => [
      id,
      modifier(sheet.abilities[abilities[id]]) +
        (sheet.skills.includes(id)
          ? prof * (expertise.has(id) ? 2 : 1)
          : nivelNaClasse(d, 'bard') >= 2
            ? Math.floor(prof / 2)
            : 0),
    ]),
  );
  const proficiency = new Set(proficiency2014(d));
  const saves = Object.fromEntries(
    (['str', 'dex', 'con', 'int', 'wis', 'cha'] as Ability[]).map((a) => [
      a,
      modifier(sheet.abilities[a]) + (proficiency.has('save: ' + a) ? prof : 0) + doItem('saves'),
    ]),
  );
  const physical = features2014(d).some(
    (f) => shortId(f.id) === 'remarkable-athlete',
  );
  for (const id of allSkills)
    if (
      !sheet.skills.includes(id) &&
      physical &&
      ['str', 'dex', 'con'].includes(abilities[id])
    )
      skills[id] =
        modifier(sheet.abilities[abilities[id]]) + Math.ceil(prof / 2);
  const especificaDe = (classId: string, nivel: number) => data.classes.find((x) => shortId(x.id) === classId)?.data.levels[nivel - 1]?.classSpecific as Record<string, unknown> | undefined;
  // Artes Marciais só sem armadura e sem escudo
  const monge = nivelNaClasse(d, 'monk');
  const artesMarciais = monge && !armors.length && !shield ? (especificaDe('monk', monge)?.martialArts as { diceCount?: number; diceValue?: number } | undefined) : undefined;
  const media = (dado: string) => { const m = /^(\d+)(?:d(\d+))?$/.exec(dado); return m ? Number(m[1]) * (m[2] ? (Number(m[2]) + 1) / 2 : 1) : 0; };
  const maiorDado = (dado: string, marcial: string) => (media(marcial) > media(dado) ? marcial : dado);
  const bonusDeAtaque = doItem('attacks'), bonusDeDano = doItem('damage');
  const attacksArmas = equipped
    .filter((i) => i.arma)
    .map((i) => {
      const w = i.arma!,
        ranged = w.alcance === 'ranged',
        marcial = artesMarciais?.diceValue && ehArmaDeMonge(i.id, w) ? `${artesMarciais.diceCount ?? 1}d${artesMarciais.diceValue}` : null,
        ability = w.propriedades.includes('finesse') || marcial
          ? Math.max(modifier(sheet.abilities.str), dex)
          : ranged
            ? dex
            : modifier(sheet.abilities.str);
      const proficient =
        (data.weaponProficiencies[i.id] ?? []).some((p) =>
          proficiency.has(p.replace(':', ': ')),
        ) || proficiency.has('weapon: ' + w.categoria + '-weapons');
      const archery =
        ranged &&
        features2014(d).some((f) => f.id.endsWith('fighting-style-archery'));
      return {
        id: i.id,
        instanciaId: i.instanciaId,
        name: i.nome,
        bonus: ability + (proficient ? prof : 0) + (archery ? 2 : 0) + (i.bonusMagico ?? 0) + bonusDeAtaque,
        damage: marcial ? maiorDado(w.dano?.dado ?? '0', marcial) : w.dano?.dado ?? '—',
        damageBonus: ability + (i.bonusMagico ?? 0) + bonusDeDano,
        duasMaos: w.danoDuasMaos ? (marcial ? maiorDado(w.danoDuasMaos.dado, marcial) : w.danoDuasMaos.dado) : undefined,
        proficient,
        heavyDisadvantage:
          race2014(d).race.size === 'Small' && w.propriedades.includes('heavy'),
        tipo: undefined as string | undefined,
        notas: (marcial ? 'Arma de monge: usa Força ou Destreza (o maior) e o dado de Artes Marciais, se for maior.' : undefined) as string | undefined,
      };
    });
  // ataque desarmado: todo personagem o tem, sem precisar equipar nada (monge: Artes Marciais)
  const desarmado = ataqueDesarmado(sheet.abilities, prof, artesMarciais ? 'monk' : '', artesMarciais ? monge : d.level, artesMarciais ? especificaDe('monk', monge) : undefined);
  // valores de cada classe; Ataque Extra não se acumula (vale o maior)
  const classValues: ValorDeClasse[] = [];
  for (const v of niveisPorClasse(d).flatMap((x) => valoresDeClasse(x.classId, x.level, sheet.abilities, prof, especificaDe(x.classId, x.level)))) {
    const i = classValues.findIndex((x) => x.chave === v.chave);
    if (i < 0) classValues.push(v); else if (Number(v.valor) > Number(classValues[i].valor)) classValues[i] = v;
  }
  const attacks = [...attacksArmas, {
    id: 'unarmed', instanciaId: undefined, name: desarmado.nome, bonus: desarmado.bonus + bonusDeAtaque, damage: desarmado.dado, damageBonus: desarmado.bonusDano, duasMaos: undefined as string | undefined, proficient: true, heavyDisadvantage: false,
    tipo: desarmado.tipo + (desarmado.magico ? ' (mágico)' : '') as string | undefined,
    notas: (desarmado.artesMarciais ? 'Artes Marciais: usa Força ou Destreza (o maior) e o dado de Artes Marciais.' : 'Sem dado: 1 de dano contundente mais o modificador de Força.') as string | undefined,
  }];
  let feet = race2014(d).sub?.speed ?? race2014(d).race.speed;
  if (temTalento2014(d, 'feat-mobile')) feet += 10;
  if (
    nivelNaClasse(d, 'barbarian') >= 5 &&
    !armors.some((i) => i.armadura?.categoria === 'heavy')
  )
    feet += 10;
  if (monge && !armors.length && !shield)
    feet += Number(especificaDe('monk', monge)?.unarmoredMovement ?? 0);
  if (
    armors.some((i) => (i.armadura?.forMin ?? 0) > sheet.abilities.str) &&
    race2014(d).race.index !== 'dwarf'
  )
    feet = Math.max(0, feet - 10);
  const cast = visoes(d).flatMap((v) => { const s = class2014(v).data.spellcasting; return s && v.level >= s.startsAtLevel ? [s] : []; })[0] ?? null;
  const armorWithoutProficiency = equipped.some(
    (i) =>
      i.armadura &&
      // "todas as armaduras" (guerreiro, paladino) vale para leves, médias e pesadas; escudos são à parte
      !(i.armadura.categoria !== 'shield' && proficiency.has('armor: all-armor')) &&
      !proficiency.has(
        'armor: ' +
          (i.armadura.categoria === 'shield'
            ? 'shields'
            : i.armadura.categoria + '-armor'),
      ),
  );
  return {
    prof,
    ac,
    skills,
    saves,
    attacks,
    passivePerception: 10 + skills.perception + (temTalento2014(d, 'feat-observant') ? 5 : 0) + doItem('passivePerception'),
    initiative:
      dex +
      doItem('initiative') +
      (temTalento2014(d, 'feat-alert') ? 5 : 0) +
      (nivelNaClasse(d, 'bard') >= 2
        ? Math.floor(prof / 2)
        : physical
          ? Math.ceil(prof / 2)
          : 0),
    classValues,
    spellDc: cast ? 8 + prof + modifier(sheet.abilities[cast.ability]) : null,
    spellAttack: cast ? prof + modifier(sheet.abilities[cast.ability]) : null,
    speed: Math.max(0, Math.round((feet * 0.3 + doItem('speed')) * 10) / 10),
    // voo da fada: igual ao deslocamento, suspenso por armadura média ou pesada
    flight: d.raceId === 'fairy' ? (armors.some((i) => i.armadura?.categoria !== 'light') ? 0 : feet * 0.3) : undefined,
    ambiguousArmor: armors.length > 1,
    armorWithoutProficiency,
    stealthDisadvantage: armors.some((i) => i.armadura?.furtividade),
  };
}

/** Talentos escolhidos pelo personagem: o da raça (humano variante) e os que tomaram o lugar de uma melhoria de atributo. */
export function talentosDoPersonagem2014(d: CharacterDraft): { escolha: string; talento: string }[] {
  const asi = d.decisions.filter((c) => /-asi-\d+$/.test(c.id)).flatMap((c) => c.optionIds.filter((o) => o in TALENTOS_2014).map((talento) => ({ escolha: c.id, talento })));
  return [...selected2014(d, 'racial-feat').filter((t) => t in TALENTOS_2014).map((talento) => ({ escolha: 'racial-feat', talento })), ...asi];
}
export const temTalento2014 = (d: CharacterDraft, id: string) => talentosDoPersonagem2014(d).some((t) => t.talento === id);
const talentosComBonus2014 = (d: CharacterDraft) => talentosDoPersonagem2014(d).filter((t) => BONUS_DE_TALENTO[t.talento]);
const podeConjurar2014 = (d: CharacterDraft) => visoes(d).some((v) => { const s = class2014(v).data.spellcasting; return !!s && v.level >= s.startsAtLevel; }) || magiasRaciais2014(d).length > 0;
/** Por que o talento não está disponível agora (lista vazia = disponível). `aoEscolher` é a escolha em que ele entraria: o que já está nela não conta como repetido. */
let avaliandoTalentos = false;   // proficiency2014 e effectiveAbilities2014 leem as escolhas: sem isto, as opções de talento chamariam a si mesmas
type ContextoDeTalento = { atributos: ReturnType<typeof effectiveAbilities2014>; prof: string[]; conjura: boolean };
// o rascunho é imutável (toda mudança cria outro objeto): a ficha chama choices2014 dezenas de vezes por desenho com o mesmo rascunho
const contextos = new WeakMap<CharacterDraft, ContextoDeTalento>();
const contextoDeTalento = (d: CharacterDraft): ContextoDeTalento => {
  const pronto = contextos.get(d); if (pronto) return pronto;
  avaliandoTalentos = true;
  try {
    const c = { atributos: effectiveAbilities2014(d, false), prof: proficiency2014(d), conjura: podeConjurar2014(d) };
    contextos.set(d, c); return c;
  } finally { avaliandoTalentos = false; }
};
export function motivosDoTalento2014(d: CharacterDraft, id: string, aoEscolher?: string, ctx?: () => ContextoDeTalento): string[] {
  const motivos: string[] = [];
  if (!TALENTOS_REPETIVEIS.has(id) && talentosDoPersonagem2014(d).some((t) => t.talento === id && t.escolha !== aoEscolher)) motivos.push('Já escolhido por este personagem.');
  const reqs = PRE_REQUISITOS_TALENTO[id] ?? [];
  if (!reqs.length) return motivos;
  const { atributos, prof, conjura } = (ctx ?? (() => contextoDeTalento(d)))();
  for (const r of reqs) {
    if ('atributo' in r) {
      if (!r.atributo.some(([a, n]) => atributos[a] >= n)) motivos.push('Exige ' + r.atributo.map(([a, n]) => rotuloAtributo(a) + ' ' + n).join(' ou ') + '.');
    } else if ('armadura' in r) {
      if (!prof.includes('armor: ' + r.armadura + '-armor') && !prof.includes('armor: all-armor')) motivos.push('Exige proficiência com armaduras ' + { light: 'leves', medium: 'médias', heavy: 'pesadas' }[r.armadura] + '.');
    } else if (!conjura) motivos.push('Exige a capacidade de conjurar ao menos uma magia.');
  }
  return motivos;
}

export function prerequisite2014(d: CharacterDraft, id: string) {
  const f = data.features.find((f) => f.id === id);
  return (f?.data.prerequisites ?? []).every((r) =>
    r.type === 'level'
      ? d.level >= (r.level ?? 99)
      : r.type === 'spell'
        ? d.decisions.some((c) => c.optionIds.includes(shortId(r.spell ?? '')))
        : r.type === 'feature'
          ? d.decisions.some((c) => c.optionIds.includes(r.feature ?? ''))
          : false,
  );
}
/** Magias de domínio e de juramento já alcançadas: sempre preparadas, fora do limite de preparo. */
export function magiasSemprePreparadas2014(d: CharacterDraft): Spell2014[] {
  if (ehMulticlasse(d)) return [...new Map(visoes(d).flatMap(magiasSemprePreparadas2014).map((s) => [s.id, s])).values()];
  const c = class2014(d), sub = data.subclasses.find((s) => s.parent === c.id && shortId(s.id) === selected2014(d, 'subclass')[0]);
  const ids = new Set((sub?.data.spells ?? []).filter((s) => s.classLevel <= d.level).map((s) => shortId(s.spell)));
  // Círculo da Terra: as magias do terreno escolhido também ficam sempre preparadas
  for (const f of features2014(d).filter((f) => shortId(f.id).startsWith('circle-of-the-land-')))
    for (const e of f.effects) if (e.type === 'grantSpell' && (e.minLevel ?? 1) <= d.level && e.spell) ids.add(shortId(e.spell));
  return spells2014.filter((s) => ids.has(s.id));
}

export function automaticSpells2014(d: CharacterDraft, includeRacial = true): Spell2014[] {
  if (ehMulticlasse(d)) {
    const daClasse = visoes(d).flatMap((v) => automaticSpells2014(v, false));
    const raciais = includeRacial ? magiasRaciais2014(d).flatMap((id) => spells2014.find((s) => s.id === id) ?? []) : [];
    return [...new Map([...daClasse, ...raciais].map((s) => [s.id, s])).values()];
  }
  const c = class2014(d),
    sub = data.subclasses.find(
      (s) =>
        s.parent === c.id && shortId(s.id) === selected2014(d, 'subclass')[0],
    );
  const ids = (sub?.data.spells ?? [])
    .filter((s) => s.classLevel <= d.level)
    .map((s) => shortId(s.spell));
  for (const f of features2014(d))
    for (const e of f.effects)
      if (e.type === 'grantSpell' && (e.minLevel ?? 1) <= d.level && e.spell)
        ids.push(shortId(e.spell));
  if (includeRacial) ids.push(...magiasRaciais2014(d));
  return [...new Set(ids)]
    .map((id) => spells2014.find((s) => s.id === id))
    .filter((s): s is Spell2014 => !!s);
}

export function equipmentRequirement2014(
  d: CharacterDraft,
  requirement?: string,
) {
  if (!requirement) return true;
  const prof = proficiency2014(d);
  if (requirement === 'chain-mail') return prof.includes('armor: heavy-armor');
  if (requirement === 'warhammers')
    return (
      prof.includes('weapon: martial-weapons') ||
      ['hill-dwarf', 'dwarf'].includes(d.raceId)
    );
  return false;
}

/** Magias que uma característica acrescenta ao grimório (Servos Mortos-vivos, Metamorfo), sem custo e sem ocupar escolha. */
export function magiasDoGrimorio2014(d: CharacterDraft): string[] {
  const ids: string[] = [];
  for (const f of features2014(d)) for (const e of f.effects) if ((e.type as string) === 'grantSpellbook' && (e.minLevel ?? 1) <= d.level && e.spell) ids.push(shortId(e.spell));
  return ids;
}
export function knownSpellIds2014(d: CharacterDraft) {
  return [...magiasDoGrimorio2014(d), ...d.decisions
    .filter(
      (c) => semPrefixo(c.id) === 'spells-known' || semPrefixo(c.id).startsWith('spellbook-level-'),
    )
    .flatMap((c) => c.optionIds)];
}

/** Pacote de equipamento em uso: o da própria origem; na personalizada, o escolhido (sem escolha, o do Acólito). */
export const pacoteDaOrigem2014 = (d: CharacterDraft) => (d.backgroundId === 'custom' ? selected2014(d, 'background-package')[0] || 'acolyte' : d.backgroundId);
const SIMBOLOS = ['amulet', 'emblem', 'reliquary'];
/** Qual origem entregou o equipamento que está na ficha (para trocar sem duplicar), e quanto ouro veio com ele. */
export function origemEntregue2014(d: CharacterDraft): { pacote: string; ouro: number } | null {
  if (!selected2014(d, 'background-equipment').includes('accepted')) return null;
  const [pacote, ouro] = selected2014(d, 'background-granted');
  return pacote ? { pacote, ouro: Number(ouro) || 0 } : { pacote: 'acolyte', ouro: 15 };
}
/** Desfaz a entrega da origem (itens iniciais dela que ainda estão no inventário e o ouro, sem ficar negativo): usada para trocar de origem. */
export function removerOrigem2014(d: CharacterDraft): CharacterDraft {
  const entregue = origemEntregue2014(d);
  if (!entregue) return d;
  return {
    ...d,
    inventory: d.inventory.filter((i) => !i.id.startsWith('background-')),
    currency: { cp: 0, sp: 0, ...d.currency, gp: Math.max(0, (d.currency?.gp ?? 0) - entregue.ouro) },
    decisions: d.decisions.filter((c) => c.id !== 'background-equipment' && c.id !== 'background-granted'),
  };
}

/** Inventário do Acólito, compartilhado pela criação e pela consulta da origem. */
export function equipamentoAcolito2014(simbolo = 'amulet'): InventoryEntry[] {
  return [
    { id: 'background-acolyte:symbol', itemId: canonicalItem2014('srd51:item/' + simbolo), quantity: 1 },
    { id: 'background-acolyte:clothes', itemId: canonicalItem2014('srd51:item/clothes-common'), quantity: 1 },
    { id: 'background-acolyte:book', itemId: 'background-prayer-book', quantity: 1, customName: 'Livro de orações' },
    { id: 'background-acolyte:incense', itemId: 'background-incense', quantity: 5, customName: 'Vareta de incenso' },
    { id: 'background-acolyte:vestments', itemId: 'background-vestments', quantity: 1, customName: 'Vestes sacerdotais' },
  ].map(item => ({ ...item, equipped: false, origin: 'starting' }));
}

/** Origem é uma transação idempotente, independente do equipamento da classe. */
export function grantBackground2014(
  d: CharacterDraft,
  holySymbol = 'amulet',
): CharacterDraft {
  if (!origem2014(d.backgroundId))
    throw Error('Origem não suportada.');
  const pacote = pacoteDaOrigem2014(d);
  const origem = origem2014(pacote)!;
  if (pacote !== 'acolyte') {
    if (selected2014(d, 'background-equipment').includes('accepted')) {
      if (origemEntregue2014(d)?.pacote !== pacote) throw Error('O equipamento de outra origem já está na ficha. Troque o equipamento da origem.');
      return d;
    }
    const inventory = [
      ...d.inventory,
      ...origem.equipamento.map((e, n) => ({ id: `background-${pacote}:${n}`, itemId: e.itemId, quantity: e.quantidade ?? 1, equipped: false, origin: 'starting' as const, ...(e.nome ? { customName: e.nome } : {}) })),
    ];
    const entregue = decide2014({ ...d, inventory, currency: { ...d.currency, cp: d.currency?.cp ?? 0, sp: d.currency?.sp ?? 0, gp: (d.currency?.gp ?? 0) + origem.ouro } }, 'background-equipment', ['accepted']);
    return decide2014(entregue, 'background-granted', [pacote, String(origem.ouro)]);
  }
  // A origem já concedida não deve duplicar itens nem moedas, mas a escolha
  // posterior do símbolo sagrado precisa substituir o símbolo anterior.
  if (selected2014(d, 'background-equipment').includes('accepted')) {
    if (origemEntregue2014(d)?.pacote !== 'acolyte') throw Error('O equipamento de outra origem já está na ficha. Troque o equipamento da origem.');
    if (!SIMBOLOS.includes(holySymbol))
      throw Error('Escolha um símbolo sagrado do catálogo.');
    const symbolId = canonicalItem2014('srd51:item/' + holySymbol);
    const oldSymbol = d.inventory.find(i => i.id === 'background-acolyte:symbol');
    if (!oldSymbol) throw Error('Símbolo sagrado da origem ausente. Revise o inventário antes de substituir.');
    if (oldSymbol.itemId === symbolId) return d;
    if (oldSymbol.quantity !== 1 || oldSymbol.equipped || oldSymbol.customName)
      throw Error('O símbolo sagrado inicial foi modificado. Revise o inventário antes de substituí-lo.');
    return { ...d, inventory: d.inventory.map(i => i.id === oldSymbol.id ? { ...i, itemId: symbolId } : i) };
  }
  if (!SIMBOLOS.includes(holySymbol))
    throw Error('Escolha um símbolo sagrado do catálogo.');
  const inventory = [...d.inventory, ...equipamentoAcolito2014(holySymbol)];
  return decide2014(
    {
      ...d,
      inventory,
      currency: {
        ...d.currency,
        cp: d.currency?.cp ?? 0,
        sp: d.currency?.sp ?? 0,
        gp: (d.currency?.gp ?? 0) + 15,
      },
    },
    'background-equipment',
    ['accepted'],
  );
}

const traitPt: Record<string, [string, string]> = {
  'dwarven-armor-training': ['Treinamento Anão com Armaduras', 'Você é proficiente com armaduras leves e médias.'],
  'fleet-of-foot': ['Pés Ligeiros', 'Seu deslocamento base é de 10,5 m.'],
  'mask-of-the-wild': ['Máscara da Natureza', 'Você pode tentar se esconder mesmo só levemente obscurecido por folhagem, chuva forte, neve, névoa e outros fenômenos naturais.'],
  'superior-darkvision': ['Visão no Escuro Superior', 'Até 36 m, penumbra é tratada como luz plena e escuridão como penumbra. Na escuridão, você distingue tons de cinza, não cores.'],
  'sunlight-sensitivity': ['Sensibilidade à Luz Solar', 'Sob luz solar direta (você ou o alvo), você tem desvantagem nas jogadas de ataque e nos testes de Sabedoria (Percepção) que dependem da visão.'],
  'drow-magic': ['Magia Drow', 'Você conhece o truque Globos de Luz. No 3º nível pode conjurar Fogo das Fadas e, no 5º, Escuridão, cada uma uma vez por descanso longo. Carisma é o atributo de conjuração.'],
  'drow-weapon-training': ['Treinamento Drow com Armas', 'Você é proficiente com rapieiras, espadas curtas e bestas de mão.'],
  'stout-resilience': ['Resiliência dos Robustos', 'Você tem vantagem nas salvaguardas contra veneno e resistência a dano de veneno.'],
  'natural-illusionist': ['Ilusionista Nato', 'Você conhece o truque Ilusão Menor. Inteligência é o seu atributo de conjuração para ele.'],
  'speak-with-small-beasts': ['Falar com Bestas Pequenas', 'Com sons e gestos, você transmite ideias simples a bestas Pequenas ou menores.'],
  'human-variant': ['Humano Variante', 'Em vez de +1 em todos os atributos, você recebe +1 em dois atributos diferentes, uma perícia e um talento.'],
  'high-elf-cantrip': ['Truque de Alto Elfo', 'Você conhece um truque à sua escolha da lista de magias de mago. Inteligência é o seu atributo de conjuração para ele.'],
  'draconic-ancestry': ['Ancestralidade Dracônica', 'Você tem ancestralidade dracônica. Escolha um tipo de dragão da tabela de Ancestralidade Dracônica. Sua arma de sopro e sua resistência a dano são determinadas pelo tipo de dragão, conforme a tabela.'],
  'breath-weapon': ['Arma de Sopro', 'Você pode usar sua ação para exalar energia destrutiva. Sua ancestralidade dracônica determina o tamanho, a forma e o tipo de dano da exalação. Cada criatura na área deve fazer uma salvaguarda, do tipo determinado pela ancestralidade. A CD é 8 + seu modificador de Constituição + seu bônus de proficiência. Uma criatura sofre 2d6 de dano se falhar, ou metade em caso de sucesso. O dano aumenta para 3d6 no 6º nível, 4d6 no 11º e 5d6 no 16º. Depois de usar a arma de sopro, você não pode usá-la novamente até terminar um descanso curto ou longo.'],
  'damage-resistance': ['Resistência a Dano', 'Você tem resistência ao tipo de dano associado à sua ancestralidade dracônica.'],
  darkvision: [
    'Visão no Escuro',
    'Até 18 m, penumbra é tratada como luz plena e escuridão como penumbra. Na escuridão, você distingue tons de cinza, não cores.',
  ],
  'dwarven-resilience': [
    'Resiliência Anã',
    'Vantagem nos testes de resistência contra veneno e resistência a dano de veneno. Não é um bônus permanente a todos os testes.',
  ],
  stonecunning: [
    'Especialista em Rochas',
    'Em testes de História sobre a origem de trabalhos em pedra, você é considerado proficiente e soma o dobro do bônus de proficiência.',
  ],
  'dwarven-combat-training': [
    'Treinamento de Combate Anão',
    'Proficiência com machado de batalha, machadinha, martelo leve e martelo de guerra.',
  ],
  'tool-proficiency': [
    'Proficiência com Ferramentas',
    'Escolha ferramentas de ferreiro, suprimentos de cervejeiro ou ferramentas de pedreiro.',
  ],
  'dwarven-toughness': [
    'Robustez Anã',
    'Seu máximo de PV aumenta em 1 no primeiro nível e em mais 1 a cada nível. Esse aumento já está incluído na ficha calculada.',
  ],
  'keen-senses': [
    'Sentidos Aguçados',
    'Proficiência em Percepção, já incluída nas perícias calculadas.',
  ],
  'fey-ancestry': [
    'Ancestralidade Feérica',
    'Vantagem em testes de resistência contra ser enfeitiçado. Magia não pode colocar você para dormir.',
  ],
  trance: [
    'Transe',
    'Elfos meditam profundamente por quatro horas em vez de dormir. A meditação concede os benefícios do sono.',
  ],
  'elf-weapon-training': [
    'Treinamento Élfico com Armas',
    'Proficiência com espada longa, espada curta, arco curto e arco longo.',
  ],
  cantrip: [
    'Truque Élfico',
    'Escolha um truque da lista de Mago. Inteligência é o atributo de conjuração desse truque.',
  ],
  'extra-language': ['Idioma Adicional', 'Escolha mais um idioma.'],
  lucky: [
    'Sortudo',
    'Quando obtiver 1 no d20 de um ataque, teste de atributo ou teste de resistência, role novamente e use o novo resultado.',
  ],
  brave: [
    'Bravura',
    'Vantagem em testes de resistência contra ficar amedrontado.',
  ],
  'halfling-nimbleness': [
    'Agilidade Halfling',
    'Você pode atravessar o espaço de criaturas de tamanho maior que o seu.',
  ],
  'naturally-stealthy': [
    'Furtividade Natural',
    'Você pode tentar se esconder mesmo quando estiver obscurecido apenas por uma criatura de tamanho maior que o seu.',
  ],
  'gnome-cunning': [
    'Esperteza Gnômica',
    'Vantagem em testes de resistência de Inteligência, Sabedoria e Carisma contra magia.',
  ],
  'artificers-lore': [
    'Conhecimento de Artífice',
    'Use o dobro da proficiência em testes de História ligados a itens mágicos, objetos alquímicos e dispositivos tecnológicos.',
  ],
  tinker: [
    'Engenhoqueiro',
    'Proficiência com ferramentas de funileiro. Com 1 hora e 10 po em materiais, crie um dispositivo minúsculo de relojoaria entre três opções; no máximo três dispositivos ativos. Combine o efeito descritivo com o mestre.',
  ],
  'skill-versatility': ['Versatilidade em Perícias', 'Escolha duas perícias.'],
  menacing: [
    'Ameaçador',
    'Proficiência em Intimidação, já incluída na ficha calculada.',
  ],
  'relentless-endurance': [
    'Resistência Implacável',
    'Quando cair a 0 PV sem morrer instantaneamente, você pode ficar com 1 PV. Só pode usar novamente após um descanso longo.',
  ],
  'savage-attacks': [
    'Ataques Selvagens',
    'Num crítico com arma corpo a corpo, role mais um dado de dano da arma e some ao dano extra do crítico.',
  ],
  'hellish-resistance': ['Resistência Infernal', 'Resistência a dano de fogo.'],
  'infernal-legacy': [
    'Legado Infernal',
    'Conhece Taumaturgia. No nível 3, pode conjurar Repreensão Infernal como magia de 2º círculo uma vez por descanso longo; no nível 5, também Escuridão uma vez por descanso longo. Carisma é o atributo dessas magias raciais.',
  ],
};
export function resourceLabel2014(id: string) {
  const labels: Record<string, string> = {
    'hit-dice': 'Dados de Vida',
    rageCount: 'Fúria',
    channelDivinityCharges: 'Canalizar Divindade',
    actionSurges: 'Surto de Ação',
    indomitableUses: 'Indomável',
    kiPoints: 'Pontos de Chi',
    sorceryPoints: 'Pontos de Feitiçaria',
    'second-wind': 'Retomar o Fôlego',
    'lay-on-hands': 'Cura pelas Mãos',
    'divine-sense': 'Sentido Divino',
    'channel-divinity': 'Canalizar Divindade',
    'wrath-of-the-storm': 'Ira da Tempestade',
    'warding-flare': 'Clarão Protetor',
    'war-priest': 'Sacerdote da Guerra',
    'bardic-inspiration': 'Inspiração de Bardo',
    'wild-shape': 'Forma Selvagem',
    'breath-weapon': 'Arma de Sopro',
    'infernal-rebuke': 'Repreensão Infernal racial',
    'infernal-darkness': 'Escuridão racial',
    'drow-faerie-fire': 'Fogo das Fadas racial',
    'drow-darkness': 'Escuridão racial',
    'fairy-faerie-fire': 'Fogo das Fadas racial',
    'fairy-enlarge': 'Aumentar/Reduzir racial',
    'relentless-endurance': 'Resistência Implacável',
    'arcane-recovery': 'Recuperação Arcana',
    'divine-intervention': 'Intervenção Divina',
    'cleansing-touch': 'Toque Purificador',
    'stroke-of-luck': 'Golpe de Sorte',
    'superiority-dice': 'Dados de Superioridade',
    'tides-of-chaos': 'Marés do Caos',
    'fey-presence': 'Presença Feérica',
    'misty-escape': 'Fuga Nebulosa',
    'dark-delirium': 'Delírio Sombrio',
    'entropic-ward': 'Proteção Entrópica',
    'illusory-self': 'Duplo Ilusório',
    portent: 'Presságio',
    'arcane-ward': 'Proteção Arcana (PV da barreira)',
    'benign-transposition': 'Transposição Benigna',
    'third-eye': 'O Terceiro Olho',
    shapechanger: 'Metamorfo',
    'master-transmuter': 'Mestre Transmutador',
  };
  return (
    labels[id] ??
    (id.startsWith('spell-slot-pacto-')
      ? 'Magia de Pacto: espaços de ' + id.slice(17) + 'º círculo'
      : id.startsWith('spell-slot-')
      ? 'Espaços de ' + id.slice(11) + 'º círculo'
      : label2014(id))
  );
}

export function proficiencyLabel2014(value: string) {
  const [kind, raw = ''] = value.split(':');
  const target = raw.trim();
  if (kind === 'save') return 'Resistência: ' + rotuloAtributo(target);
  if (kind === 'language') return 'Idioma: ' + (idioma2014[target] ?? target);
  if (ROTULO_VEICULO[target]) return ROTULO_VEICULO[target];
  const categories: Record<string, string> = {
    'light-armor': 'Armaduras leves',
    'medium-armor': 'Armaduras médias',
    'heavy-armor': 'Armaduras pesadas',
    shields: 'Escudos',
    'all-armor': 'Todas as armaduras',
    'crossbows-light': 'Bestas leves',
    'light-hammers': 'Martelos leves',
    'simple-weapons': 'Armas simples',
    'martial-weapons': 'Armas marciais',
  };
  if (categories[target]) return categories[target];
  const item =
    data.itemIds['srd51:item/' + target] ??
    Object.keys(data.weaponProficiencies).find((id) =>
      data.weaponProficiencies[id].includes('weapon:' + target),
    );
  return (
    (kind === 'tool' ? 'Ferramenta: ' : '') +
    (item ? (srdItem(item)?.nome ?? target) : target.replaceAll('-', ' '))
  );
}

/** Dado de vida do nível N do personagem (o da classe em que ele foi ganho). */
export const dadoDoNivel2014 = (d: CharacterDraft, level: number): number =>
  data.classes.find((c) => shortId(c.id) === (classesPorNivel(d)[level - 1] ?? d.classId))!.data.hitDie;
/** "Guerreiro" ou, com multiclasse, "Guerreiro 3 / Mago 2". */
export const rotuloDasClasses2014 = (d: CharacterDraft) => (ehMulticlasse(d) ? niveisPorClasse(d).map((x) => label2014(x.classId) + ' ' + x.level).join(' / ') : label2014(d.classId));
function storedHpRoll2014(d: CharacterDraft, level: number) {
  const n = Number(selected2014(d, 'hp-roll-confirmed-' + level)[0]);
  const die = dadoDoNivel2014(d, level);
  return Number.isSafeInteger(n) && n >= 1 && n <= die
    ? n
    : Math.floor(die / 2) + 1;
}
export function progressLevel2014(d: CharacterDraft, level: number) {
  if (!Number.isSafeInteger(level) || level < 1 || level > 20)
    throw Error('Nível inválido.');
  return change2014(d, {
    level,
    ...(d.classesPorNivel ? { classesPorNivel: d.classesPorNivel.slice(0, level) } : {}),
    hpRolls: d.hpRolls
      ? Array.from(
          { length: level - 1 },
          (_, i) => d.hpRolls?.[i] ?? storedHpRoll2014(d, i + 2),
        )
      : undefined,
  });
}
export function hpMode2014(d: CharacterDraft, rolled: boolean) {
  return change2014(d, {
    hpRolls: rolled
      ? Array.from(
          { length: d.level - 1 },
          (_, i) => d.hpRolls?.[i] ?? storedHpRoll2014(d, i + 2),
        )
      : undefined,
  });
}
export function hpRoll2014(d: CharacterDraft, level: number, value: number) {
  if (
    !d.hpRolls ||
    level < 2 ||
    level > d.level ||
    !Number.isSafeInteger(value) ||
    value < 1 ||
    value > dadoDoNivel2014(d, level)
  )
    throw Error('Rolagem de PV inválida.');
  const rolls = [...d.hpRolls];
  rolls[level - 2] = value;
  return change2014(d, { hpRolls: rolls });
}
