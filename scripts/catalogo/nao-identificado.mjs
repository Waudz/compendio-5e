#!/usr/bin/env node
/** Apresentação NÃO IDENTIFICADA dos itens mágicos: nome neutro e base mundana, sem duplicar registro, descrição nem imagem.
 *  Regras por prefixo do ID e associações explícitas para as exceções. Usado pelo gerador do catálogo; executado direto, aplica o
 *  mapeamento ao arquivo já gerado e recalcula o sha256. Itens mundanos não são alterados.
 *
 *  Uso: node scripts/catalogo/nao-identificado.mjs [arquivo]
 */
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// famílias de bases compatíveis para os itens que o mestre (ou o jogador) escolhe na aquisição
const ESPADAS = ['greatsword', 'longsword', 'rapier', 'scimitar', 'shortsword'];
const CORTANTES = ['greatsword', 'longsword', 'scimitar'];
const ARMAS = ['battleaxe', 'blowgun', 'club', 'crossbow-hand', 'crossbow-heavy', 'crossbow-light', 'dagger', 'dart', 'flail', 'glaive', 'greataxe', 'greatclub', 'greatsword', 'halberd',
  'handaxe', 'javelin', 'lance', 'light-hammer', 'longbow', 'longsword', 'mace', 'maul', 'morningstar', 'net', 'pike', 'quarterstaff', 'rapier', 'scimitar', 'shortbow', 'shortsword',
  'sickle', 'sling', 'spear', 'trident', 'war-pick', 'warhammer', 'whip'];
const ARMADURAS = ['padded-armor', 'leather-armor', 'studded-leather-armor', 'hide-armor', 'chain-shirt', 'scale-mail', 'breastplate', 'half-plate-armor', 'ring-mail', 'chain-mail', 'splint-armor', 'plate-armor'];
const METALICAS = ['chain-shirt', 'scale-mail', 'breastplate', 'half-plate-armor', 'ring-mail', 'chain-mail', 'splint-armor', 'plate-armor'];
const MUNICOES = ['arrow', 'crossbow-bolt', 'sling-bullet', 'blowgun-needle'];

/** Escudo +1, +2 e +3: registros próprios (o legado os juntava às armaduras). O gerador os acrescenta se faltarem. */
export const ESCUDOS_MAGICOS = [['uncommon', 1], ['rare', 2], ['very-rare', 3]].map(([raridade, n]) => (
  { id: `shield-${n}`, en: `Shield, +${n}`, nome: `Escudo, +${n}`, categoria: 'magico', subtipo: 'shield', raridade, sintonia: false, espaco: 'shield' }));

/** Base fixa: o nome não identificado é o da própria base. */
const FIXAS = {
  'shield-1': 'shield', 'shield-2': 'shield', 'shield-3': 'shield',
  'animated-shield': 'shield', 'arrow-catching-shield': 'shield', 'shield-of-missile-attraction': 'shield', 'spellguard-shield': 'shield',
  'demon-armor': 'plate-armor', 'dwarven-plate': 'plate-armor', 'plate-armor-of-etherealness': 'plate-armor', 'armor-of-invulnerability': 'plate-armor',
  'glamoured-studded-leather-armor': 'studded-leather-armor', 'elven-chain': 'chain-shirt',
  'dagger-of-venom': 'dagger', 'berserker-axe': 'greataxe', 'dwarven-thrower': 'warhammer', 'hammer-of-thunderbolts': 'maul', 'javelin-of-lightning': 'javelin',
  'mace-of-disruption': 'mace', 'mace-of-smiting': 'mace', 'mace-of-terror': 'mace', 'oathbow': 'longbow', 'scimitar-of-speed': 'scimitar', 'sun-blade': 'longsword',
  'trident-of-fish-command': 'trident', 'arrow-of-slaying': 'arrow',
  ...Object.fromEntries(['black', 'blue', 'brass', 'bronze', 'copper', 'gold', 'green', 'red', 'silver', 'white'].map(c => [`dragon-scale-mail-${c}`, 'scale-mail'])),
};
/** Base escolhida: [nome genérico, bases compatíveis]. O nome não identificado do exemplar é o da base escolhida. */
const ESCOLHA = {
  ...Object.fromEntries([1, 2, 3].flatMap(n => [[`weapon-${n}`, ['Arma', ARMAS]], [`armor-${n}`, ['Armadura', ARMADURAS]], [`ammunition-${n}`, ['Munição', MUNICOES]]])),
  'vicious-weapon': ['Arma', ARMAS], 'dragon-slayer': ['Espada', [...ESPADAS, 'greataxe', 'battleaxe', 'warhammer', 'spear']], 'giant-slayer': ['Arma', [...ESPADAS, 'greataxe', 'battleaxe', 'handaxe']],
  'dancing-sword': ['Espada', ESPADAS], 'defender': ['Espada', ESPADAS], 'flame-tongue': ['Espada', ESPADAS], 'frost-brand': ['Espada', ESPADAS], 'holy-avenger': ['Espada', ESPADAS],
  'luck-blade': ['Espada', ESPADAS], 'nine-lives-stealer': ['Espada', ESPADAS], 'sword-of-life-stealing': ['Espada', ESPADAS], 'sword-of-sharpness': ['Espada', CORTANTES],
  'sword-of-wounding': ['Espada', ESPADAS], 'vorpal-sword': ['Espada', CORTANTES],
  'adamantine-armor': ['Armadura', METALICAS], 'mithral-armor': ['Armadura', METALICAS], 'armor-of-resistance': ['Armadura', ARMADURAS], 'armor-of-vulnerability': ['Armadura', ARMADURAS],
};
/** Sem peça com números de arma ou armadura: [prefixo do ID, nome neutro, base mundana quando existe]. A primeira regra que casar vale. */
const REGRAS = [
  ['potion-of-', 'Poção'], ['oil-of-', 'Óleo'], ['philter-of-', 'Frasco', 'vial'], ['spell-scroll', 'Pergaminho'], ['restorative-ointment', 'Unguento'],
  ['universal-solvent', 'Frasco', 'vial'], ['sovereign-glue', 'Frasco', 'vial'], ['decanter-', 'Garrafa', 'bottle-glass'], ['efreeti-bottle', 'Garrafa', 'bottle-glass'],
  ['eversmoking-bottle', 'Garrafa', 'bottle-glass'], ['iron-flask', 'Frasco', 'flask-or-tankard'], ['marvelous-pigments', 'Pigmentos'],
  ['ring-of-', 'Anel'], ['wand-of-', 'Varinha', 'wand'], ['staff-of-', 'Cajado', 'staff'], ['rod-of-', 'Bastão', 'rod'], ['immovable-rod', 'Bastão', 'rod'],
  ['amulet-', 'Amuleto', 'amulet'], ['periapt-', 'Amuleto', 'amulet'], ['talisman-', 'Talismã', 'amulet'], ['necklace-', 'Colar'], ['medallion-', 'Medalhão'], ['brooch-', 'Broche'], ['scarab-', 'Escaravelho'],
  ['cloak-', 'Manto'], ['mantle-', 'Manto'], ['cape-', 'Capa'], ['wings-', 'Capa'], ['robe-', 'Robe', 'robes'], ['boots-', 'Botas'], ['winged-boots', 'Botas'], ['slippers-', 'Chinelos'],
  ['belt-', 'Cinto'], ['gloves-', 'Luvas'], ['gauntlets-', 'Manoplas'], ['bracers-', 'Braceletes'], ['helm-', 'Elmo'], ['hat-', 'Chapéu'], ['headband-', 'Bandana'], ['circlet-', 'Diadema'],
  ['eyes-', 'Lentes'], ['goggles-', 'Óculos'], ['ioun-stone', 'Pedra'], ['stone-', 'Pedra'], ['elemental-gem', 'Gema'], ['gem-', 'Gema'], ['pearl-', 'Pérola'], ['bead-', 'Conta'],
  ['figurine-', 'Estatueta'], ['feather-token', 'Pena'], ['manual-', 'Livro', 'book'], ['tome-', 'Livro', 'book'], ['deck-', 'Baralho'],
  ['bag-', 'Bolsa', 'pouch'], ['handy-haversack', 'Mochila', 'backpack'], ['efficient-quiver', 'Aljava', 'quiver'], ['portable-hole', 'Tecido'],
  ['carpet-', 'Tapete'], ['horn-', 'Trompa'], ['pipes-', 'Flauta'], ['chime-', 'Sino', 'bell'], ['crystal-ball', 'Esfera de cristal'], ['orb-', 'Orbe', 'orb'], ['sphere-', 'Esfera'],
  ['censer-', 'Incensário', 'censer'], ['brazier-', 'Braseiro'], ['bowl-', 'Tigela'], ['lantern-', 'Lanterna', 'lantern-hooded'], ['mirror-', 'Espelho', 'mirror-steel'], ['candle-', 'Vela', 'candle'],
  ['dust-', 'Pó'], ['rope-', 'Corda', 'rope-hempen-50-feet'], ['broom-', 'Vassoura'], ['folding-boat', 'Caixa'], ['instant-fortress', 'Cubo'], ['cube-', 'Cubo'], ['cubic-gate', 'Cubo'],
  ['apparatus-', 'Aparato'], ['dimensional-shackles', 'Algemas', 'manacles'], ['iron-bands', 'Esfera de ferro'], ['horseshoes-', 'Ferraduras'], ['well-', 'Tecido'], ['wind-fan', 'Leque'],
];

export function naoIdentificado(item, porId) {
  if (item.raridade === 'mundano') return undefined;
  const fixa = FIXAS[item.id];
  if (fixa) return { nome: porId.get(fixa).nome, baseId: fixa };
  const escolha = ESCOLHA[item.id];
  if (escolha) return { nome: escolha[0], bases: escolha[1] };
  const regra = REGRAS.find(([prefixo]) => item.id.startsWith(prefixo));
  if (!regra) throw new Error('Item mágico sem apresentação não identificada: ' + item.id);
  const [, nome, base] = regra;
  // varinhas do mago de guerra não começam por "wand-of-"
  return { nome, ...(base ? { baseId: base } : {}) };
}
export function comNaoIdentificado(entrada) {
  const itens = [...entrada, ...ESCUDOS_MAGICOS.filter(e => !entrada.some(i => i.id === e.id))].sort((a, b) => a.id.localeCompare(b.id));
  const porId = new Map(itens.map(i => [i.id, i]));
  return itens.map(({ naoIdentificado: _antigo, ...item }) => {
    if (item.id.startsWith('wand-of-the-war-mage')) return { ...item, naoIdentificado: { nome: 'Varinha', baseId: 'wand' } };
    const apresentacao = naoIdentificado(item, porId);
    if (!apresentacao) return item;
    for (const base of [apresentacao.baseId, ...(apresentacao.bases ?? [])]) {
      if (base && porId.get(base)?.raridade !== 'mundano') throw new Error(`Base inexistente ou não mundana em ${item.id}: ${base}`);
    }
    return { ...item, naoIdentificado: apresentacao };
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const arquivo = resolve(process.argv[2] ?? 'src/catalogue/data/srd-2014-items.json');
  const documento = JSON.parse(await readFile(arquivo, 'utf8'));
  documento.items = comNaoIdentificado(documento.items);
  documento.count = documento.items.length;
  documento.sha256 = createHash('sha256').update(JSON.stringify(documento.items)).digest('hex');
  await writeFile(arquivo, JSON.stringify(documento, null, 1) + '\n');
  console.log(JSON.stringify({ adaptados: documento.items.filter(i => i.naoIdentificado).length, sha256: documento.sha256 }));
}
