/** Itens mundanos que o arquivo SRD não trazia: comida e bebida, mercadorias, pedras preciosas, joias, objetos de arte, pós usados como
 *  componente de magia, venenos e jogos. Nomes e valores de referência são fatos de jogo; os textos são próprios.
 *  O valor é de referência: o preço de um comerciante é definido no comércio, e nada vira moeda sozinho. */
import type { SrdItem } from './item-schema';
import { itensDeIngrediente, textosDeIngrediente } from './ingredientes';
import { TEXTOS_DOS_ITENS_DO_COMPENDIO } from './textosDosItensDoCompendio';

type Moeda = 'cp' | 'sp' | 'gp';
/** [id, nome em português, nome em inglês, valor, moeda, peso em kg (0 = desprezível)] */
type Linha = [string, string, string, number, Moeda, number];

const ALIMENTOS: Linha[] = [
  ['pao', 'Pão (um)', 'Bread loaf', 2, 'cp', 0.25], ['queijo', 'Queijo (pedaço)', 'Cheese hunk', 1, 'sp', 0.25], ['carne', 'Carne (pedaço)', 'Meat chunk', 3, 'sp', 0.25],
  ['carne-seca', 'Carne seca (porção)', 'Jerky', 2, 'sp', 0.1], ['peixe-salgado', 'Peixe salgado (porção)', 'Salted fish', 1, 'sp', 0.25], ['frutas', 'Frutas frescas (porção)', 'Fresh fruit', 4, 'cp', 0.25],
  ['frutas-secas', 'Frutas secas (porção)', 'Dried fruit', 1, 'sp', 0.1], ['legumes', 'Legumes e verduras (porção)', 'Vegetables', 2, 'cp', 0.25], ['nozes', 'Nozes e castanhas (porção)', 'Nuts', 1, 'sp', 0.1],
  ['ovos', 'Ovos (meia dúzia)', 'Eggs', 3, 'cp', 0.3], ['mel', 'Mel (pote)', 'Honey pot', 5, 'sp', 0.5], ['doces', 'Doces (porção)', 'Sweets', 1, 'sp', 0.1],
  ['refeicao-pobre', 'Refeição pobre', 'Poor meal', 6, 'cp', 0], ['refeicao-modesta', 'Refeição modesta', 'Modest meal', 3, 'sp', 0], ['banquete', 'Banquete (por pessoa)', 'Banquet', 10, 'gp', 0],
  ['cerveja-caneca', 'Cerveja (caneca)', 'Ale mug', 4, 'cp', 0.5], ['cerveja-galao', 'Cerveja (galão)', 'Ale gallon', 2, 'sp', 4], ['vinho-comum', 'Vinho comum (jarra)', 'Common wine', 2, 'sp', 2],
  ['vinho-fino', 'Vinho fino (garrafa)', 'Fine wine', 10, 'gp', 0.7], ['hidromel', 'Hidromel (garrafa)', 'Mead', 5, 'sp', 0.7], ['leite', 'Leite (jarro)', 'Milk jug', 2, 'cp', 1], ['suco', 'Suco de frutas (jarro)', 'Fruit juice', 5, 'cp', 1],
];
const MERCADORIAS: Linha[] = [
  ['trigo', 'Trigo (0,5 kg)', 'Wheat', 1, 'cp', 0.5], ['farinha', 'Farinha (0,5 kg)', 'Flour', 2, 'cp', 0.5], ['sal', 'Sal (0,5 kg)', 'Salt', 5, 'cp', 0.5], ['ferro', 'Ferro (0,5 kg)', 'Iron', 1, 'sp', 0.5],
  ['cobre', 'Cobre (0,5 kg)', 'Copper', 5, 'sp', 0.5], ['prata-bruta', 'Prata bruta (0,5 kg)', 'Silver', 5, 'gp', 0.5], ['ouro-bruto', 'Ouro bruto (0,5 kg)', 'Gold', 50, 'gp', 0.5],
  ['lona', 'Lona (1 m²)', 'Canvas', 1, 'sp', 0.5], ['tecido-algodao', 'Tecido de algodão (1 m²)', 'Cotton cloth', 5, 'sp', 0.3], ['linho', 'Linho (1 m²)', 'Linen', 5, 'gp', 0.3], ['seda', 'Seda (1 m²)', 'Silk', 10, 'gp', 0.2],
  ['gengibre', 'Gengibre (0,5 kg)', 'Ginger', 1, 'gp', 0.5], ['canela', 'Canela (0,5 kg)', 'Cinnamon', 2, 'gp', 0.5], ['pimenta', 'Pimenta (0,5 kg)', 'Pepper', 2, 'gp', 0.5], ['cravo', 'Cravo (0,5 kg)', 'Cloves', 3, 'gp', 0.5], ['acafrao', 'Açafrão (0,5 kg)', 'Saffron', 15, 'gp', 0.5],
  ['galinha', 'Galinha', 'Chicken', 2, 'cp', 2], ['cabra', 'Cabra', 'Goat', 1, 'gp', 30], ['ovelha', 'Ovelha', 'Sheep', 2, 'gp', 35], ['porco', 'Porco', 'Pig', 3, 'gp', 60], ['vaca', 'Vaca', 'Cow', 10, 'gp', 300], ['boi', 'Boi', 'Ox', 15, 'gp', 400],
];
const GEMAS: Linha[] = ([
  [10, ['agata:Ágata', 'azurita:Azurita', 'quartzo-azul:Quartzo azul', 'hematita:Hematita', 'lapis-lazuli:Lápis-lazúli', 'malaquita:Malaquita', 'obsidiana:Obsidiana', 'olho-de-tigre:Olho de tigre', 'turquesa:Turquesa']],
  [50, ['cornalina:Cornalina', 'calcedonia:Calcedônia', 'citrino:Citrino', 'jaspe:Jaspe', 'pedra-da-lua:Pedra da lua', 'onix:Ônix', 'quartzo:Quartzo', 'zircao:Zircão']],
  [100, ['ambar:Âmbar', 'ametista:Ametista', 'coral:Coral', 'granada:Granada', 'jade:Jade', 'azeviche:Azeviche', 'perola:Pérola', 'espinelio:Espinélio', 'turmalina:Turmalina']],
  [500, ['agua-marinha:Água-marinha', 'perola-negra:Pérola negra', 'peridoto:Peridoto', 'topazio:Topázio', 'alexandrita:Alexandrita']],
  [1000, ['opala:Opala', 'opala-de-fogo:Opala de fogo', 'safira:Safira', 'esmeralda:Esmeralda']],
  [5000, ['diamante:Diamante', 'rubi:Rubi', 'jacinto:Jacinto']],
] as [number, string[]][]).flatMap(([valor, nomes]) => nomes.map(n => { const [id, nome] = n.split(':'); return [`gema-${id}`, nome, `Gemstone ${id.replace(/-/g, ' ')}`, valor, 'gp', 0] as Linha; }));
const JOIAS: Linha[] = [
  ['anel-de-prata', 'Anel de prata', 'Silver ring', 25, 'gp', 0], ['anel-de-ouro', 'Anel de ouro', 'Gold ring', 75, 'gp', 0], ['brincos', 'Par de brincos', 'Earrings', 50, 'gp', 0], ['pulseira-de-prata', 'Pulseira de prata', 'Silver bracelet', 25, 'gp', 0],
  ['bracelete-de-ouro', 'Bracelete de ouro', 'Gold bracelet', 250, 'gp', 0.1], ['broche', 'Broche cravejado', 'Jeweled brooch', 250, 'gp', 0], ['colar-de-contas', 'Colar de contas', 'Bead necklace', 25, 'gp', 0.1], ['colar-de-perolas', 'Colar de pérolas', 'Pearl necklace', 250, 'gp', 0.1],
  ['corrente-de-ouro', 'Corrente de ouro', 'Gold chain', 100, 'gp', 0.2], ['diadema', 'Diadema', 'Circlet', 750, 'gp', 0.5], ['coroa', 'Coroa cravejada', 'Jeweled crown', 2500, 'gp', 1],
];
const ARTE: Linha[] = [
  ['estatueta', 'Estatueta esculpida', 'Carved statuette', 25, 'gp', 0.5], ['calice-de-prata', 'Cálice de prata', 'Silver chalice', 25, 'gp', 0.5], ['tapecaria', 'Tapeçaria', 'Tapestry', 250, 'gp', 5],
  ['pintura', 'Pintura emoldurada', 'Framed painting', 250, 'gp', 3], ['calice-de-ouro', 'Cálice de ouro', 'Gold chalice', 750, 'gp', 1], ['caixa-de-musica', 'Caixa de música', 'Music box', 750, 'gp', 0.5], ['reliquia-antiga', 'Relíquia antiga', 'Ancient relic', 2500, 'gp', 2],
];
const COMPONENTES: Linha[] = [
  ['po-de-diamante', 'Pó de diamante (25 PO)', 'Diamond dust', 25, 'gp', 0], ['po-de-rubi', 'Pó de rubi (50 PO)', 'Ruby dust', 50, 'gp', 0], ['po-de-prata', 'Pó de prata (frasco)', 'Powdered silver', 100, 'gp', 0.1],
  ['po-de-ouro', 'Pó de ouro (25 PO)', 'Gold dust', 25, 'gp', 0], ['ervas-e-incensos', 'Ervas e incensos de ritual', 'Ritual herbs and incense', 10, 'gp', 0.1],
];
const VENENOS: Linha[] = ([
  ['sangue-de-assassino', 'Sangue de assassino', "Assassin's blood", 150], ['fumaca-de-othur', 'Fumaça de othur queimado', 'Burnt othur fumes', 500], ['muco-de-rastejador', 'Muco de rastejador', 'Crawler mucus', 200],
  ['veneno-drow', 'Veneno drow', 'Drow poison', 200], ['essencia-de-eter', 'Essência de éter', 'Essence of ether', 300], ['malicia', 'Malícia', 'Malice', 250], ['lagrimas-da-meia-noite', 'Lágrimas da meia-noite', 'Midnight tears', 1500],
  ['oleo-de-taggit', 'Óleo de taggit', 'Oil of taggit', 400], ['tintura-palida', 'Tintura pálida', 'Pale tincture', 250], ['veneno-de-verme-purpura', 'Veneno de verme púrpura', 'Purple worm poison', 2000],
  ['veneno-de-serpente', 'Veneno de serpente', 'Serpent venom', 200], ['torpor', 'Torpor', 'Torpor', 600], ['soro-da-verdade', 'Soro da verdade', 'Truth serum', 150], ['veneno-de-wyvern', 'Veneno de wyvern', 'Wyvern poison', 1200],
] as [string, string, string, number][]).map(([id, nome, en, valor]) => [`veneno-${id}`, `${nome} (dose)`, en, valor, 'gp', 0] as Linha);
const JOGOS: Linha[] = [['jogo-xadrez-do-dragao', 'Xadrez do dragão', 'Dragonchess set', 1, 'gp', 0.25], ['jogo-tres-dragoes', 'Baralho dos três dragões', 'Three-dragon ante set', 1, 'gp', 0]];

const GRUPOS: { categoria: SrdItem['categoria']; linhas: Linha[]; texto: string }[] = [
  { categoria: 'alimento', linhas: ALIMENTOS, texto: 'Comida ou bebida comum, vendida em tavernas, feiras e armazéns.' },
  { categoria: 'mercadoria', linhas: MERCADORIAS, texto: 'Mercadoria de troca: costuma ser negociada pelo valor de referência.' },
  { categoria: 'tesouro', linhas: GEMAS, texto: 'Pedra preciosa. O valor é uma referência para uma pedra de bom tamanho e qualidade; pode servir como componente de magia que peça esse valor.' },
  { categoria: 'tesouro', linhas: JOIAS, texto: 'Joia. O valor varia com o material, o acabamento e a história da peça.' },
  { categoria: 'tesouro', linhas: ARTE, texto: 'Objeto de arte ou de valor, vendido a colecionadores e comerciantes.' },
  { categoria: 'mercadoria', linhas: COMPONENTES, texto: 'Material usado como componente de magias que o peçam, no valor indicado.' },
  { categoria: 'mercadoria', linhas: VENENOS, texto: 'Veneno. Efeitos, salvaguarda e forma de aplicação são os da regra de venenos usada na mesa.' },
  { categoria: 'ferramenta', linhas: JOGOS, texto: 'Conjunto de jogo.' },
];

/** Partes colhidas de criaturas: sem valor nem peso de referência, porque dependem da criatura e de quem compra. */
const MATERIAIS: [string, string, string][] = [
  ['presa', 'Presa de criatura', 'Fang'], ['garra', 'Garra de criatura', 'Claw'], ['escama', 'Escama de criatura', 'Scale'], ['couro-de-criatura', 'Couro de criatura', 'Creature hide'],
  ['osso-de-criatura', 'Osso de criatura', 'Creature bone'], ['chifre', 'Chifre de criatura', 'Horn'], ['glandula', 'Glândula de criatura', 'Creature gland'], ['veneno-extraido', 'Veneno extraído', 'Harvested venom'],
];
const TEXTO_MATERIAL = 'Material colhido de uma criatura. O valor e o uso dependem da criatura de origem; anote-os na ficha do item.';
export const itensDoCompendio: readonly SrdItem[] = [
  ...GRUPOS.flatMap(g => g.linhas.map(([id, nome, en, v, u, peso]): SrdItem => ({ id, en, nome, categoria: g.categoria, custo: { v, u }, ...(peso ? { peso } : {}), raridade: 'mundano' }))),
  ...MATERIAIS.map(([id, nome, en]): SrdItem => ({ id: `material-${id}`, en, nome, categoria: 'material-criatura', raridade: 'mundano' })),
  ...itensDeIngrediente,
];
/** Cada item tem texto próprio; o do grupo só vale para o que não tiver. */
export const textosDoCompendio: Readonly<Record<string, string>> = Object.fromEntries([...GRUPOS.flatMap(g => g.linhas.map(l => [l[0], TEXTOS_DOS_ITENS_DO_COMPENDIO[l[0]] ?? g.texto])), ...MATERIAIS.map(l => [`material-${l[0]}`, TEXTO_MATERIAL]), ...Object.entries(textosDeIngrediente)]);
const ids = new Set(itensDoCompendio.map(i => i.id));
/** Item desta lista: o jogador o recebe como exemplar próprio (não depende da lista de itens livres do banco). */
export const ehDoCompendio = (id: string) => ids.has(id);
