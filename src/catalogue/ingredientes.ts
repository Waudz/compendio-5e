/** Ingredientes: plantas, fungos, minerais, líquidos e partes de animais comuns, usados em remédios, venenos, tintas, fogos e outras
 *  receitas da mesa. São mercadorias mundanas, sem valor de referência: o preço varia com a região, a estação e a procura, e é definido
 *  no comércio. Os textos são próprios, descrevem o que se vê e para que costuma servir, e deixam o efeito de cada receita com a mesa. */
import type { SrdItem } from './item-schema';

export type Ingrediente = { id: string; nome: string; en: string; tipo: TipoDeIngrediente; texto: string };
export const TIPOS_DE_INGREDIENTE = { erva: 'Erva e planta', fungo: 'Fungo e musgo', mineral: 'Mineral', liquido: 'Líquido e resina', animal: 'Parte de animal' } as const;
export type TipoDeIngrediente = keyof typeof TIPOS_DE_INGREDIENTE;

const L: [TipoDeIngrediente, string, string, string, string][] = [
  ['erva', 'ervas-medicinais', 'Ervas medicinais (maço)', 'Medicinal herbs', 'Maço de folhas e flores secas, atado com barbante. É a base de chás, emplastros e unguentos de cura simples.'],
  ['erva', 'salvia', 'Sálvia (maço)', 'Sage', 'Folhas aveludadas, verde-acinzentadas, de cheiro forte e resinoso. Serve para defumar ambientes e preparar infusões.'],
  ['erva', 'alecrim', 'Alecrim (maço)', 'Rosemary', 'Ramos duros com folhas finas como agulhas. Cheiro intenso que lembra pinheiro e cânfora.'],
  ['erva', 'lavanda', 'Lavanda (maço)', 'Lavender', 'Espigas de flores roxas e perfumadas. Costumam ir em sachês, banhos e remédios calmantes.'],
  ['erva', 'camomila', 'Camomila (maço)', 'Chamomile', 'Pequenas flores brancas de miolo amarelo. Daí saem chás suaves para dor, febre e noites mal dormidas.'],
  ['erva', 'hortela', 'Hortelã (maço)', 'Mint', 'Folhas verdes e frescas que deixam um frio na boca. Usada em chás, conservas e remédios para o estômago.'],
  ['erva', 'arruda', 'Arruda (maço)', 'Rue', 'Folhas azuladas de cheiro amargo e penetrante. Muita gente a pendura na porta para espantar mau-olhado.'],
  ['erva', 'losna', 'Losna (maço)', 'Wormwood', 'Folhas prateadas e muito amargas. Entra em licores fortes e em remédios contra vermes.'],
  ['erva', 'alho', 'Alho (cabeça)', 'Garlic', 'Bulbo branco de dentes firmes e cheiro marcante. Tempero, remédio caseiro e proteção popular contra criaturas da noite.'],
  ['erva', 'valeriana', 'Raiz de valeriana', 'Valerian root', 'Raiz escura e retorcida, de cheiro forte e meio azedo. Seca e moída, vira infusão para dormir.'],
  ['erva', 'urtiga', 'Urtiga (maço)', 'Nettle', 'Folhas serrilhadas que queimam a pele ao toque. Cozida, perde o ardor e serve de comida, fibra e remédio.'],
  ['erva', 'beladona', 'Beladona (ramo)', 'Belladonna', 'Ramo com bagas pretas e brilhantes, tão bonitas quanto perigosas. Planta venenosa, procurada por herboristas e envenenadores.'],
  ['erva', 'aconito', 'Acônito (flor)', 'Wolfsbane', 'Flor roxa em forma de capuz sobre raiz escura. Muito tóxica, cercada de superstição e usada em venenos.'],
  ['erva', 'dedaleira', 'Dedaleira (ramo)', 'Foxglove', 'Haste alta com flores em forma de sino, rosadas e manchadas por dentro. Tóxica, mas de uso medicinal em doses minúsculas.'],
  ['erva', 'cicuta', 'Cicuta (ramo)', 'Hemlock', 'Planta de caule manchado e flores brancas em guarda-chuva, parecida com ervas comestíveis. Venenosa.'],
  ['erva', 'mandragora', 'Raiz de mandrágora', 'Mandrake root', 'Raiz grossa e bifurcada que lembra um corpo pequeno. Cercada de lendas, vale caro quando é fresca e inteira.'],
  ['erva', 'visco', 'Visco (ramo)', 'Mistletoe', 'Ramo de folhas ovais e bagas brancas, colhido de árvores velhas. Tem lugar em ritos de druidas e em remédios populares.'],
  ['erva', 'folha-de-fumo', 'Folha de fumo', 'Tobacco leaf', 'Folha larga, curada e prensada em rolos. Queimada ou mascada, serve de passatempo e de moeda de troca.'],
  ['erva', 'linho-bruto', 'Fibra de linho (feixe)', 'Raw flax', 'Feixe de fibras longas e claras, ainda sem fiar. Matéria-prima de cordas, panos e pavios.'],
  ['erva', 'flor-de-gelo', 'Flor-de-gelo', 'Frostbloom', 'Flor pálida que só abre em lugares frios, com pétalas que parecem cristal. Murcha rápido se esquentar.'],
  ['erva', 'raiz-de-sangue', 'Raiz-de-sangue', 'Bloodroot', 'Raiz vermelha que sangra seiva escura ao ser cortada. Tinge a pele, o pano e a água.'],
  ['fungo', 'cogumelo-comum', 'Cogumelos do campo (cesta)', 'Field mushrooms', 'Cesta de cogumelos de chapéu claro, colhidos de manhã. Bons de comer, desde que se saiba distingui-los dos falsos.'],
  ['fungo', 'cogumelo-luminoso', 'Cogumelo luminoso', 'Glowcap', 'Cogumelo de caverna que emite um brilho fraco e esverdeado. Pendurado numa corda, serve de lanterna fraca por alguns dias.'],
  ['fungo', 'cogumelo-do-sono', 'Cogumelo-do-sono', 'Sleepcap', 'Chapéu cinzento e liso, de cheiro doce e enjoativo. Quem o prepara sabe que a dose faz toda a diferença.'],
  ['fungo', 'musgo-de-caverna', 'Musgo de caverna', 'Cave moss', 'Tapete úmido e macio que cresce longe da luz. Retém água e serve de curativo de emergência.'],
  ['fungo', 'liquen-de-pedra', 'Líquen de pedra', 'Stone lichen', 'Crosta amarelada raspada de rochas expostas. Fornece corante e entra em tinturas.'],
  ['fungo', 'esporos-de-mofo', 'Esporos de mofo (frasco)', 'Mold spores', 'Frasco rolhado com pó verde-escuro. Ao abrir, solta um cheiro de porão e faz espirrar.'],
  ['mineral', 'enxofre', 'Enxofre (porção)', 'Sulfur', 'Pó ou pedaços amarelos de cheiro azedo. Queima com chama azulada e fumaça sufocante; usado em fogos, remédios e fumigações.'],
  ['mineral', 'salitre', 'Salitre (porção)', 'Saltpeter', 'Cristais brancos e amargos raspados de paredes úmidas e esterco curtido. Ingrediente de pólvoras e conservas.'],
  ['mineral', 'carvao', 'Carvão (saco)', 'Charcoal', 'Saco de lascas pretas e leves, de madeira queimada sem ar. Combustível, filtro de água e pigmento.'],
  ['mineral', 'cal', 'Cal virgem (saco)', 'Quicklime', 'Pó branco e cáustico que esquenta ao contato com água. Usado em argamassa, curtumes e limpeza.'],
  ['mineral', 'alumen', 'Alúmen (porção)', 'Alum', 'Cristais incolores de gosto adstringente. Fixa tinturas, estanca pequenos cortes e clareia couro.'],
  ['mineral', 'cinabrio', 'Cinábrio (porção)', 'Cinnabar', 'Pedra de um vermelho vivo, pesada e venenosa. Moída, dá o pigmento mais caro das iluminuras.'],
  ['mineral', 'azougue', 'Azougue (frasco)', 'Quicksilver', 'Metal líquido e prateado que escorre em gotas redondas. Raro, tóxico e cobiçado por alquimistas.'],
  ['mineral', 'pedra-pomes', 'Pedra-pomes', 'Pumice', 'Pedra vulcânica leve e cheia de buracos, que flutua na água. Alisa couro, pergaminho e pele.'],
  ['mineral', 'cinzas', 'Cinzas (saco)', 'Ashes', 'Saco de cinzas de madeira, finas e cinzentas. Faz sabão, adubo, lixívia e marca de ritual.'],
  ['liquido', 'vinagre', 'Vinagre (jarra)', 'Vinegar', 'Jarra de líquido azedo e transparente. Conserva alimentos, limpa ferimentos e dissolve crostas de cal.'],
  ['liquido', 'aguardente', 'Aguardente (garrafa)', 'Distilled spirit', 'Garrafa de bebida destilada, forte e límpida. Serve de bebida, desinfetante e solvente de tinturas.'],
  ['liquido', 'cera-de-abelha', 'Cera de abelha (bloco)', 'Beeswax', 'Bloco âmbar e macio, de cheiro suave de mel. Vira vela, selo, impermeabilizante e base de unguentos.'],
  ['liquido', 'resina-de-pinheiro', 'Resina de pinheiro', 'Pine resin', 'Gotas pegajosas e douradas, endurecidas ao ar. Servem de cola, de tocha e de verniz.'],
  ['liquido', 'seiva-leitosa', 'Seiva leitosa (frasco)', 'Milky sap', 'Líquido branco e grosso de certas árvores, que irrita a pele. Seca virando uma película elástica.'],
  ['liquido', 'oleo-de-linhaca', 'Óleo de linhaça (frasco)', 'Linseed oil', 'Óleo âmbar e viscoso que endurece ao secar. Base de tintas, vernizes e lubrificantes.'],
  ['liquido', 'sangue-de-animal', 'Sangue de animal (frasco)', 'Animal blood', 'Frasco com sangue de caça ou de açougue, tampado e salgado para durar. Usado em rituais, embutidos e tintas escuras.'],
  ['animal', 'penas', 'Penas (punhado)', 'Feathers', 'Punhado de penas limpas e escolhidas. Servem para flechas, pincéis, enchimento e adornos.'],
  ['animal', 'pena-de-corvo', 'Pena de corvo', 'Raven feather', 'Pena longa e negra, de reflexo azulado. Muito usada para escrever e em superstições de agouro.'],
  ['animal', 'teia-de-aranha', 'Fios de teia de aranha', 'Spider silk strands', 'Novelo de fios finos e pegajosos, colhidos com paciência. Muito resistentes para a espessura.'],
  ['animal', 'osso-moido', 'Osso moído (saco)', 'Bone meal', 'Saco de pó claro de ossos de animais. Adubo, ingrediente de cola e de alguns pigmentos.'],
  ['animal', 'pelo-de-animal', 'Pelo de animal (feixe)', 'Animal hair', 'Feixe de pelos de um mesmo animal. Dá pincel, corda, feltro e fio.'],
  ['animal', 'asas-de-morcego', 'Asas secas de morcego', 'Dried bat wings', 'Par de asas finas, enrugadas e secas ao sol. Aparece em receitas populares e em muita superstição.'],
  ['animal', 'escamas-de-peixe', 'Escamas de peixe (punhado)', 'Fish scales', 'Punhado de escamas prateadas e translúcidas. Dão brilho a tintas, cola e enfeites.'],
];
export const INGREDIENTES: readonly Ingrediente[] = L.map(([tipo, slug, nome, en, texto]) => ({ id: `ingrediente-${slug.normalize('NFD').replace(/[\u0300-\u036f]/g, '')}`, nome, en, tipo, texto }));
export const itensDeIngrediente: readonly SrdItem[] = INGREDIENTES.map((i): SrdItem => ({ id: i.id, en: i.en, nome: i.nome, categoria: 'mercadoria', subtipo: `ingrediente-${i.tipo}`, raridade: 'mundano' }));
export const textosDeIngrediente: Readonly<Record<string, string>> = Object.fromEntries(INGREDIENTES.map(i => [i.id, i.texto]));
export const ehIngrediente = (id: string) => id.startsWith('ingrediente-');
/** Tipo de um item de ingrediente, ou `undefined` se não for um. */
export const tipoDeIngrediente = (item: { subtipo?: string }): TipoDeIngrediente | undefined => {
  const t = item.subtipo?.replace(/^ingrediente-/, '');
  return item.subtipo?.startsWith('ingrediente-') && t && t in TIPOS_DE_INGREDIENTE ? (t as TipoDeIngrediente) : undefined;
};
