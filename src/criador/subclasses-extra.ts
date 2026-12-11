// Subclasses do Livro do Jogador (2014) que não estão no SRD 5.1. Só a mecânica, em resumos escritos pelo Compêndio (nenhum texto
// de livro é copiado); o texto completo é o do livro da mesa. Domínios de clérigo ficam em `dominios-extra`. Nada de 2024.
import dados from "./data/character-2014.json";

type Efeito = Record<string, unknown>;
/** `[id, nível, nome, resumo, efeitos]` */
type Habilidade = [string, number, string, string, Efeito[]?];
/** Opção de uma escolha obrigatória (manobra, totem, disciplina...): `[id, nome, resumo, efeitos]`. */
type Opcao = [string, string, string, Efeito[]?];
export type SubclasseExtra = {
  id: string; classe: string; nome: string; descricao: string; habilidades: Habilidade[]; opcoes?: Opcao[];
  /** Magias sempre preparadas por nível de classe (juramentos). */ magias?: Record<number, string[]>;
  /** Magias acrescentadas à lista da classe (patronos). */ expandidas?: string[];
};

const escolher = (id: string, choose: number, de: Opcao[]): Efeito => ({ type: "choice", id, choose, grants: "trait", from: de.map(o => "srd51:feature/" + o[0]) });
/** Reserva de usos própria da subclasse: `[nível, quantidade]`, do menor para o maior. */
const usos = (id: string, ...steps: [number, number][]): Efeito => ({ type: "pool", id, steps });
const proficiencia = (category: string, target: string): Efeito => ({ type: "proficiency", category, target });

const MANOBRAS: Opcao[] = [
  ["maneuver-commanders-strike", "Golpe do Comandante", "Abra mão de um ataque e use uma ação bônus: um aliado usa a reação para atacar e soma o dado de superioridade ao dano."],
  ["maneuver-disarming-attack", "Ataque Desarmante", "Ao acertar, some o dado ao dano; o alvo faz salvaguarda de Força ou solta um item que segura."],
  ["maneuver-distracting-strike", "Golpe Distrativo", "Ao acertar, some o dado ao dano; o próximo ataque de outra criatura contra o alvo, antes do seu próximo turno, tem vantagem."],
  ["maneuver-evasive-footwork", "Passo Evasivo", "Ao se mover, role o dado e some à CA enquanto se move."],
  ["maneuver-feinting-attack", "Finta", "Com uma ação bônus, finja contra uma criatura a até 1,5 m: vantagem no próximo ataque contra ela neste turno; se acertar, some o dado ao dano."],
  ["maneuver-goading-attack", "Ataque Provocador", "Ao acertar, some o dado ao dano; o alvo faz salvaguarda de Sabedoria ou tem desvantagem para atacar outros que não você até o fim do seu próximo turno."],
  ["maneuver-lunging-attack", "Ataque Estendido", "Em um ataque corpo a corpo, aumente o alcance em 1,5 m; se acertar, some o dado ao dano."],
  ["maneuver-maneuvering-attack", "Ataque de Manobra", "Ao acertar, some o dado ao dano; um aliado usa a reação para se mover até metade do deslocamento sem provocar ataque do alvo."],
  ["maneuver-menacing-attack", "Ataque Ameaçador", "Ao acertar, some o dado ao dano; o alvo faz salvaguarda de Sabedoria ou fica amedrontado até o fim do seu próximo turno."],
  ["maneuver-parry", "Aparar", "Ao sofrer dano corpo a corpo, use a reação para reduzi-lo no valor do dado mais o modificador de Destreza."],
  ["maneuver-precision-attack", "Ataque Preciso", "Some o dado à jogada de ataque, antes ou depois de rolar, antes de saber o resultado."],
  ["maneuver-pushing-attack", "Ataque Empurrão", "Ao acertar, some o dado ao dano; alvo Grande ou menor faz salvaguarda de Força ou é empurrado até 4,5 m."],
  ["maneuver-rally", "Reanimar", "Com uma ação bônus, um aliado que vê ou ouve você ganha PV temporários iguais ao dado mais o seu modificador de Carisma."],
  ["maneuver-riposte", "Contra-ataque", "Quando uma criatura erra um ataque corpo a corpo em você, use a reação para atacá-la; se acertar, some o dado ao dano."],
  ["maneuver-sweeping-attack", "Ataque Varredor", "Ao acertar corpo a corpo, outra criatura a até 1,5 m do alvo e ao seu alcance sofre o valor do dado, se a jogada também a acertaria."],
  ["maneuver-trip-attack", "Ataque Derrubador", "Ao acertar, some o dado ao dano; alvo Grande ou menor faz salvaguarda de Força ou fica caído."],
];
const FERRAMENTAS: [string, string][] = [
  ["alchemists-supplies", "Suprimentos de alquimista"], ["brewers-supplies", "Suprimentos de cervejeiro"], ["calligraphers-supplies", "Suprimentos de calígrafo"],
  ["carpenters-tools", "Ferramentas de carpinteiro"], ["cartographers-tools", "Ferramentas de cartógrafo"], ["cobblers-tools", "Ferramentas de sapateiro"],
  ["cooks-utensils", "Utensílios de cozinheiro"], ["glassblowers-tools", "Ferramentas de vidreiro"], ["jewelers-tools", "Ferramentas de joalheiro"],
  ["leatherworkers-tools", "Ferramentas de coureiro"], ["masons-tools", "Ferramentas de pedreiro"], ["painters-supplies", "Suprimentos de pintor"],
  ["potters-tools", "Ferramentas de oleiro"], ["smiths-tools", "Ferramentas de ferreiro"], ["tinkers-tools", "Ferramentas de funileiro"],
  ["weavers-tools", "Ferramentas de tecelão"], ["woodcarvers-tools", "Ferramentas de entalhador"],
];
const ARTESAO: Opcao[] = FERRAMENTAS.map(([id, nome]) => ["student-of-war-" + id, nome, "Proficiência com " + nome.toLowerCase() + ".", [proficiencia("tool", id)]]);

const TOTEM_3: Opcao[] = [
  ["totem-spirit-bear", "Urso", "Em fúria, você tem resistência a todo dano, exceto psíquico."],
  ["totem-spirit-eagle", "Águia", "Em fúria e sem armadura pesada, ataques de oportunidade contra você têm desvantagem e você pode Disparar com uma ação bônus."],
  ["totem-spirit-wolf", "Lobo", "Em fúria, seus aliados têm vantagem em ataques corpo a corpo contra criaturas hostis a até 1,5 m de você."],
];
const TOTEM_6: Opcao[] = [
  ["totem-aspect-bear", "Urso", "Dobra sua capacidade de carga e dá vantagem em testes de Força para empurrar, puxar, erguer ou quebrar."],
  ["totem-aspect-eagle", "Águia", "Enxerga com nitidez até 1,6 km e não tem desvantagem em Percepção na penumbra."],
  ["totem-aspect-wolf", "Lobo", "Rastreia em ritmo rápido e se move em silêncio em ritmo normal."],
];
const TOTEM_14: Opcao[] = [
  ["totem-attunement-bear", "Urso", "Em fúria, criaturas hostis a até 1,5 m de você têm desvantagem para atacar outros alvos."],
  ["totem-attunement-eagle", "Águia", "Em fúria, você voa com o seu deslocamento; cai se terminar o turno no ar sem apoio."],
  ["totem-attunement-wolf", "Lobo", "Em fúria, ao acertar corpo a corpo, use a ação bônus para derrubar criatura Grande ou menor."],
];

const DISCIPLINAS_3: Opcao[] = [
  ["discipline-fangs-of-the-fire-snake", "Presas da Serpente de Fogo", "Ao Atacar, gaste 1 chi: golpes desarmados ganham 3 m de alcance e causam fogo; ao acertar, gaste mais 1 chi para +1d10 de fogo."],
  ["discipline-fist-of-four-thunders", "Punho dos Quatro Trovões", "Gaste 2 chi para conjurar Onda Trovejante."],
  ["discipline-fist-of-unbroken-air", "Punho do Ar Contínuo", "2 chi, alvo a até 9 m: salvaguarda de Força ou 3d10 contundente (+1d10 por chi extra), empurrado até 6 m e caído."],
  ["discipline-rush-of-the-gale-spirits", "Investida dos Espíritos da Ventania", "Gaste 2 chi para conjurar Lufada de Vento."],
  ["discipline-shape-the-flowing-river", "Moldar o Rio Corrente", "1 chi: molde água ou gelo em uma área de 9 m."],
  ["discipline-sweeping-cinder-strike", "Golpe das Brasas Varredoras", "Gaste 2 chi para conjurar Mãos Flamejantes."],
  ["discipline-water-whip", "Chicote de Água", "2 chi, alvo a até 9 m: salvaguarda de Destreza ou 3d10 contundente (+1d10 por chi extra), e fica caído ou é puxado até 7,5 m."],
];
const DISCIPLINAS_6: Opcao[] = [...DISCIPLINAS_3,
  ["discipline-clench-of-the-north-wind", "Aperto do Vento Norte", "Gaste 3 chi para conjurar Imobilizar Pessoa."],
  ["discipline-gong-of-the-summit", "Gongo do Cume", "Gaste 3 chi para conjurar Despedaçar."]];
const DISCIPLINAS_11: Opcao[] = [...DISCIPLINAS_6,
  ["discipline-flames-of-the-phoenix", "Chamas da Fênix", "Gaste 4 chi para conjurar Bola de Fogo."],
  ["discipline-mist-stance", "Postura da Névoa", "Gaste 4 chi para conjurar Forma Gasosa em você."],
  ["discipline-ride-the-wind", "Cavalgar o Vento", "Gaste 4 chi para conjurar Voo em você."]];
const DISCIPLINAS_17: Opcao[] = [...DISCIPLINAS_11,
  ["discipline-breath-of-winter", "Sopro do Inverno", "Gaste 6 chi para conjurar Cone de Frio."],
  ["discipline-eternal-mountain-defense", "Defesa da Montanha Eterna", "Gaste 5 chi para conjurar Pele de Pedra em você."],
  ["discipline-river-of-hungry-flame", "Rio de Chama Voraz", "Gaste 5 chi para conjurar Muralha de Fogo."],
  ["discipline-wave-of-rolling-earth", "Onda de Terra Rolante", "Gaste 6 chi para conjurar Muralha de Pedra."]];

const escola = (id: string, nome: string, descricao: string, instruida: string, escolaDe: string, habilidades: Habilidade[], opcoes?: Opcao[]): SubclasseExtra => ({
  id, classe: "wizard", nome, descricao,
  habilidades: [[id + "-savant", 2, instruida, `O ouro e o tempo para copiar uma magia de ${escolaDe} para o seu grimório caem pela metade.`], ...habilidades],
  ...(opcoes ? { opcoes } : {}),
});
const PEDRA: Opcao[] = [
  ["transmuters-stone-darkvision", "Pedra: visão no escuro", "Quem carrega a pedra tem visão no escuro de 18 m."],
  ["transmuters-stone-speed", "Pedra: deslocamento", "Quem carrega a pedra ganha +3 m de deslocamento caminhando."],
  ["transmuters-stone-constitution", "Pedra: salvaguarda de Constituição", "Quem carrega a pedra tem proficiência em salvaguardas de Constituição.", [proficiencia("save", "con")]],
  ["transmuters-stone-acid", "Pedra: resistência a ácido", "Quem carrega a pedra tem resistência a dano ácido."],
  ["transmuters-stone-cold", "Pedra: resistência a frio", "Quem carrega a pedra tem resistência a dano de frio."],
  ["transmuters-stone-fire", "Pedra: resistência a fogo", "Quem carrega a pedra tem resistência a dano de fogo."],
  ["transmuters-stone-lightning", "Pedra: resistência a elétrico", "Quem carrega a pedra tem resistência a dano elétrico."],
  ["transmuters-stone-thunder", "Pedra: resistência a trovejante", "Quem carrega a pedra tem resistência a dano trovejante."],
];

export const SUBCLASSES_EXTRA: SubclasseExtra[] = [
  { id: "totem-warrior", classe: "barbarian", nome: "Guerreiro Totêmico", descricao: "Um bárbaro guiado por um espírito animal, escolhendo urso, águia ou lobo.",
    habilidades: [
      ["spirit-seeker", 3, "Buscador Espiritual", "Conjura Sentido Bestial e Falar com Animais como rituais."],
      ["totem-spirit", 3, "Espírito Totêmico", "Escolha o animal que fortalece sua fúria.", [escolher("totem", 1, TOTEM_3)]],
      ["aspect-of-the-beast", 6, "Aspecto da Fera", "Escolha um benefício animal permanente.", [escolher("totem", 1, TOTEM_6)]],
      ["spirit-walker", 10, "Andarilho Espiritual", "Conjura Comunhão com a Natureza como ritual."],
      ["totemic-attunement", 14, "Sintonia Totêmica", "Escolha o poder totêmico supremo.", [escolher("totem", 1, TOTEM_14)]],
    ], opcoes: [...TOTEM_3, ...TOTEM_6, ...TOTEM_14] },
  { id: "valor", classe: "bard", nome: "Colégio da Bravura", descricao: "Um bardo de campo de batalha: armaduras médias, escudo, armas marciais e inspiração para o combate.",
    habilidades: [
      ["valor-proficiencies", 3, "Proficiências da Bravura", "Proficiência com armaduras médias, escudos e armas marciais.", [proficiencia("armor", "medium-armor"), proficiencia("armor", "shields"), proficiencia("weapon", "martial-weapons")]],
      ["combat-inspiration", 3, "Inspiração em Combate", "Quem tem sua Inspiração pode somar o dado ao dano de uma arma, ou usar a reação para somá-lo à CA contra um ataque."],
      ["valor-extra-attack", 6, "Ataque Extra", "Ataca duas vezes ao usar a ação Atacar."],
      ["battle-magic", 14, "Magia de Batalha", "Depois de conjurar uma magia de bardo com uma ação, faça um ataque com arma como ação bônus."],
    ] },
  { id: "moon", classe: "druid", nome: "Círculo da Lua", descricao: "Um druida que luta transformado, com formas animais mais fortes.",
    habilidades: [
      ["combat-wild-shape", 2, "Forma Selvagem de Combate", "Transforma-se com uma ação bônus; transformado, pode gastar um espaço de magia com ação bônus para recuperar 1d8 PV por círculo."],
      ["circle-forms", 2, "Formas do Círculo", "Assume feras de ND até 1; a partir do 6º nível, ND até o nível de druida dividido por 3."],
      ["primal-strike", 6, "Golpe Primitivo", "Ataques em forma animal contam como mágicos."],
      ["elemental-wild-shape", 10, "Forma Selvagem Elemental", "Gaste dois usos para virar um elemental do ar, da terra, do fogo ou da água."],
      ["thousand-forms", 14, "Mil Formas", "Conjura Alterar-se à vontade."],
    ] },
  { id: "battle-master", classe: "fighter", nome: "Mestre de Batalha", descricao: "Um guerreiro tático que usa manobras alimentadas por dados de superioridade.",
    habilidades: [
      ["combat-superiority", 3, "Superioridade em Combate", "Você tem 4 dados de superioridade (d8), 5 no 7º e 6 no 15º nível, recuperados em descanso curto ou longo. Aprenda três manobras. CD: 8 + proficiência + Força ou Destreza.",
        [usos("superiority-dice", [3, 4], [7, 5], [15, 6]), escolher("manobras", 3, MANOBRAS)]],
      ["student-of-war", 3, "Estudante da Guerra", "Proficiência com um tipo de ferramenta de artesão.", [escolher("ferramenta", 1, ARTESAO)]],
      ["know-your-enemy", 7, "Conheça Seu Inimigo", "Observando por 1 minuto fora de combate, compare duas características da criatura com as suas."],
      ["additional-maneuvers-7", 7, "Manobras Adicionais (7º)", "Aprenda mais duas manobras.", [escolher("manobras", 2, MANOBRAS)]],
      ["improved-combat-superiority-10", 10, "Superioridade Aprimorada", "Os dados de superioridade viram d10."],
      ["additional-maneuvers-10", 10, "Manobras Adicionais (10º)", "Aprenda mais duas manobras.", [escolher("manobras", 2, MANOBRAS)]],
      ["relentless", 15, "Implacável", "Ao rolar iniciativa sem dados de superioridade, recupera um."],
      ["additional-maneuvers-15", 15, "Manobras Adicionais (15º)", "Aprenda mais duas manobras.", [escolher("manobras", 2, MANOBRAS)]],
      ["improved-combat-superiority-18", 18, "Superioridade Aprimorada (18º)", "Os dados de superioridade viram d12."],
    ], opcoes: [...MANOBRAS, ...ARTESAO] },
  { id: "eldritch-knight", classe: "fighter", nome: "Cavaleiro Místico", descricao: "Um guerreiro que aprende magias de mago, sobretudo de abjuração e evocação.",
    habilidades: [
      ["knight-spellcasting", 3, "Conjuração", "Conjura magias de mago com Inteligência: 2 truques (3 no 10º) e magias conhecidas, de abjuração ou evocação; as ganhas no 3º, 8º, 14º e 20º podem ser de qualquer escola."],
      ["weapon-bond", 3, "Vínculo com Arma", "Vincula até duas armas: não pode ser desarmado delas e as invoca com uma ação bônus."],
      ["war-magic", 7, "Magia de Guerra", "Depois de conjurar um truque com a ação, ataque com arma como ação bônus."],
      ["eldritch-strike", 10, "Golpe Místico", "Quem você acerta com arma tem desvantagem na próxima salvaguarda contra sua magia, até o fim do seu próximo turno."],
      ["arcane-charge", 15, "Investida Arcana", "Ao usar o Surto de Ação, teleporte-se até 9 m."],
      ["improved-war-magic", 18, "Magia de Guerra Aprimorada", "Depois de conjurar uma magia com a ação, ataque com arma como ação bônus."],
    ] },
  { id: "shadow", classe: "monk", nome: "Caminho da Sombra", descricao: "Um monge furtivo que usa o chi para criar escuridão e saltar entre sombras.",
    habilidades: [
      ["shadow-arts", 3, "Artes das Sombras", "Gaste 2 chi para conjurar Escuridão, Visão no Escuro, Passar sem Rastro ou Silêncio; aprende o truque Ilusão Menor."],
      ["shadow-step", 6, "Passo das Sombras", "Na penumbra ou escuridão, use a ação bônus para teleportar até 18 m para outra sombra e ter vantagem no próximo ataque corpo a corpo."],
      ["cloak-of-shadows", 11, "Manto das Sombras", "Na penumbra ou escuridão, use a ação para ficar invisível até atacar, conjurar ou entrar em luz plena."],
      ["opportunist", 17, "Oportunista", "Use a reação para atacar uma criatura a até 1,5 m de você que acabou de ser atingida por outra."],
    ] },
  { id: "four-elements", classe: "monk", nome: "Caminho dos Quatro Elementos", descricao: "Um monge que canaliza o chi em disciplinas de fogo, água, ar e terra.",
    habilidades: [
      ["elemental-attunement", 3, "Sintonia Elemental", "Com uma ação, produza pequenos efeitos de fogo, água, ar ou terra."],
      ["disciple-of-the-elements", 3, "Discípulo dos Elementos", "Aprenda uma disciplina. O chi máximo por conjuração é 2, e sobe para 3 (5º), 4 (9º), 5 (13º) e 6 (17º).", [escolher("disciplina", 1, DISCIPLINAS_3)]],
      ["elemental-discipline-6", 6, "Disciplina Elemental (6º)", "Aprenda mais uma disciplina.", [escolher("disciplina", 1, DISCIPLINAS_6)]],
      ["elemental-discipline-11", 11, "Disciplina Elemental (11º)", "Aprenda mais uma disciplina.", [escolher("disciplina", 1, DISCIPLINAS_11)]],
      ["elemental-discipline-17", 17, "Disciplina Elemental (17º)", "Aprenda mais uma disciplina.", [escolher("disciplina", 1, DISCIPLINAS_17)]],
    ], opcoes: DISCIPLINAS_17 },
  { id: "ancients", classe: "paladin", nome: "Juramento dos Anciões", descricao: "Um paladino que protege a luz, a vida e a alegria, com poderes ligados à natureza.",
    habilidades: [
      ["natures-wrath", 3, "Canalizar Divindade: Ira da Natureza", "Prende uma criatura a até 3 m com vinhas: salvaguarda de Força ou Destreza ou fica contida; repete no fim de cada turno."],
      ["turn-the-faithless", 3, "Canalizar Divindade: Expulsar os Infiéis", "Fadas e corruptores a até 9 m fazem salvaguarda de Sabedoria ou ficam expulsos por 1 minuto."],
      ["aura-of-warding", 7, "Aura de Proteção Mágica", "Você e aliados a até 3 m (9 m no 18º) têm resistência a dano de magias."],
      ["undying-sentinel", 15, "Sentinela Imortal", "Ao cair a 0 PV sem morrer de imediato, fica com 1 PV (uma vez por descanso longo); não sofre os efeitos do envelhecimento."],
      ["elder-champion", 20, "Campeão Ancestral", "Por 1 minuto: recupera 10 PV no início do turno, conjura magias de paladino de 1 ação como ação bônus e inimigos a até 3 m têm desvantagem nas salvaguardas contra elas."],
    ], magias: { 3: ["ensnaring-strike", "speak-with-animals"], 5: ["moonbeam", "misty-step"], 9: ["plant-growth", "protection-from-energy"], 13: ["ice-storm", "stoneskin"], 17: ["commune-with-nature", "tree-stride"] } },
  { id: "vengeance", classe: "paladin", nome: "Juramento da Vingança", descricao: "Um paladino que persegue quem cometeu grandes males.",
    habilidades: [
      ["abjure-enemy", 3, "Canalizar Divindade: Abjurar Inimigo", "Uma criatura a até 18 m faz salvaguarda de Sabedoria ou fica amedrontada e parada por 1 minuto; se passar, anda pela metade. Corruptores e mortos-vivos têm desvantagem."],
      ["vow-of-enmity", 3, "Canalizar Divindade: Voto de Inimizade", "Ação bônus: vantagem nos ataques contra uma criatura a até 3 m por 1 minuto."],
      ["relentless-avenger", 7, "Vingador Implacável", "Ao acertar um ataque de oportunidade, mova-se até metade do deslocamento sem provocar."],
      ["soul-of-vengeance", 15, "Alma de Vingança", "Quando o alvo do voto ataca, use a reação para atacá-lo corpo a corpo."],
      ["avenging-angel", 20, "Anjo Vingador", "Por 1 hora: voo de 18 m e uma aura de 9 m que amedronta inimigos (Sabedoria); ataques contra os amedrontados têm vantagem."],
    ], magias: { 3: ["bane", "hunters-mark"], 5: ["hold-person", "misty-step"], 9: ["haste", "protection-from-energy"], 13: ["banishment", "dimension-door"], 17: ["hold-monster", "scrying"] } },
  { id: "beast-master", classe: "ranger", nome: "Mestre das Feras", descricao: "Um patrulheiro que luta ao lado de um companheiro animal.",
    habilidades: [
      ["rangers-companion", 3, "Companheiro do Patrulheiro", "Uma fera de ND 1/4 ou menor, de tamanho Médio ou menor. Soma sua proficiência à CA, ataques, dano e proficiências; PV máximo de pelo menos 4 vezes o seu nível. Você a comanda com sua ação."],
      ["exceptional-training", 7, "Treinamento Excepcional", "Quando a fera não atacar, use a ação bônus para mandá-la Disparar, Desengajar, Esquivar ou Ajudar."],
      ["bestial-fury", 11, "Fúria Bestial", "A fera ataca duas vezes, ou usa Ataques Múltiplos, quando você a manda atacar."],
      ["share-spells", 15, "Compartilhar Magias", "Magias que você conjura em si também afetam a fera a até 9 m."],
    ] },
  { id: "assassin", classe: "rogue", nome: "Assassino", descricao: "Um ladino especialista em emboscadas, disfarces e venenos.",
    habilidades: [
      ["assassin-proficiencies", 3, "Proficiências de Assassino", "Proficiência com kit de disfarce e kit de venenos.", [proficiencia("tool", "disguise-kit"), proficiencia("tool", "poisoners-kit")]],
      ["assassinate", 3, "Assassinar", "Vantagem contra quem ainda não agiu no combate; acertos em criaturas surpresas são críticos."],
      ["infiltration-expertise", 9, "Perícia em Infiltração", "Cria identidades falsas (7 dias e 25 po)."],
      ["impostor", 13, "Impostor", "Imita a fala, a escrita e o comportamento de outra pessoa."],
      ["death-strike", 17, "Golpe Letal", "Criatura surpresa atingida faz salvaguarda de Constituição (CD 8 + proficiência + Destreza) ou sofre o dobro do dano."],
    ] },
  { id: "arcane-trickster", classe: "rogue", nome: "Trapaceiro Arcano", descricao: "Um ladino que aprende magias de mago, sobretudo de encantamento e ilusão.",
    habilidades: [
      ["trickster-spellcasting", 3, "Conjuração", "Conjura magias de mago com Inteligência: Mãos Mágicas e mais 2 truques (3 no 10º); magias de encantamento ou ilusão, e as ganhas no 3º, 8º, 14º e 20º de qualquer escola."],
      ["mage-hand-legerdemain", 3, "Prestidigitação com Mãos Mágicas", "Suas Mãos Mágicas ficam invisíveis e podem guardar, retirar e abrir coisas com sua ação bônus.", [{ type: "grantSpell", spell: "srd51:spell/mage-hand", minLevel: 3 }]],
      ["magical-ambush", 9, "Emboscada Mágica", "Escondido, o alvo tem desvantagem na salvaguarda contra sua magia."],
      ["versatile-trickster", 13, "Trapaceiro Versátil", "As Mãos Mágicas podem distrair um alvo e dar vantagem nos seus ataques."],
      ["spell-thief", 17, "Ladrão de Magias", "Use a reação para negar a magia de quem a conjura contra você e tomá-la por algumas horas."],
    ] },
  { id: "wild-magic", classe: "sorcerer", nome: "Magia Selvagem", descricao: "Um feiticeiro cuja magia vem do caos e produz efeitos imprevisíveis.",
    habilidades: [
      ["wild-magic-surge", 1, "Surto de Magia Selvagem", "Depois de conjurar uma magia de 1º círculo ou maior, o mestre pode pedir um d20; com 1, role na tabela de surtos do livro."],
      ["tides-of-chaos", 1, "Marés do Caos", "Vantagem em um ataque, teste ou salvaguarda. Volta no descanso longo ou quando ocorre um surto.", [usos("tides-of-chaos", [1, 1])]],
      ["bend-luck", 6, "Dobrar a Sorte", "Reação e 2 pontos de feitiçaria: some ou subtraia 1d4 de uma jogada de outra criatura."],
      ["controlled-chaos", 14, "Caos Controlado", "Role duas vezes na tabela de surtos e escolha."],
      ["spell-bombardment", 18, "Bombardeio Mágico", "Uma vez por turno, role mais um dado de dano quando algum tirar o máximo."],
    ] },
  { id: "archfey", classe: "warlock", nome: "A Arquifada", descricao: "Um bruxo de pacto feérico, mestre em encantar, amedrontar e escapar.",
    habilidades: [
      ["fey-presence", 1, "Presença Feérica", "Criaturas em um cubo de 3 m fazem salvaguarda de Sabedoria ou ficam enfeitiçadas ou amedrontadas até o fim do seu próximo turno. Uma vez por descanso curto.", [usos("fey-presence", [1, 1])]],
      ["misty-escape", 6, "Fuga Nebulosa", "Ao sofrer dano, use a reação para ficar invisível e teleportar até 18 m. Uma vez por descanso curto.", [usos("misty-escape", [6, 1])]],
      ["beguiling-defenses", 10, "Defesas Sedutoras", "Imune a ser enfeitiçado e pode devolver o encanto a quem o tentar."],
      ["dark-delirium", 14, "Delírio Sombrio", "Uma criatura a até 18 m faz salvaguarda de Sabedoria ou fica presa em uma ilusão por 1 minuto. Uma vez por descanso curto.", [usos("dark-delirium", [14, 1])]],
    ], expandidas: ["faerie-fire", "sleep", "calm-emotions", "phantasmal-force", "blink", "plant-growth", "dominate-beast", "greater-invisibility", "dominate-person", "seeming"] },
  { id: "great-old-one", classe: "warlock", nome: "O Grande Antigo", descricao: "Um bruxo de pacto com um ser incompreensível, com poderes sobre a mente.",
    habilidades: [
      ["awakened-mind", 1, "Mente Desperta", "Fala por telepatia com uma criatura que você vê a até 9 m."],
      ["entropic-ward", 6, "Proteção Entrópica", "Reação: desvantagem em um ataque contra você; se errar, seu próximo ataque contra o atacante tem vantagem. Uma vez por descanso curto.", [usos("entropic-ward", [6, 1])]],
      ["thought-shield", 10, "Escudo de Pensamentos", "Seus pensamentos não podem ser lidos; resistência a dano psíquico, devolvido a quem o causar."],
      ["create-thrall", 14, "Criar Servo", "Toque um humanoide incapacitado para enfeitiçá-lo até que o efeito seja removido."],
    ], expandidas: ["dissonant-whispers", "hideous-laughter", "detect-thoughts", "phantasmal-force", "clairvoyance", "sending", "dominate-beast", "black-tentacles", "dominate-person", "telekinesis"] },
  escola("abjuration", "Escola de Abjuração", "Um mago que domina magias de proteção.", "Abjuração Instruída", "abjuração", [
    ["arcane-ward", 2, "Proteção Arcana", "Ao conjurar uma magia de abjuração de 1º círculo ou maior, você cria uma barreira mágica sobre si, que dura até o próximo descanso longo. Os PV máximos dela são 2 × seu nível de mago + seu modificador de Inteligência. Quando você sofre dano, a barreira o absorve primeiro; o que passar do que resta nela vale para você. Enquanto ela existir, conjurar uma abjuração de 1º círculo ou maior a recupera em PV iguais a 2 × o círculo do espaço gasto. Depois de criada, ela só pode ser criada de novo depois de um descanso longo. Use «Criar barreira» ao conjurar a primeira abjuração; o contador mostra os PV que restam nela.", [usos("arcane-ward", [2, 1])]],
    ["projected-ward", 6, "Proteção Projetada", "Quando uma criatura que você veja a até 9 m sofre dano, use a reação para que a sua Proteção Arcana absorva esse dano. Se o dano reduzir a barreira a 0 PV, o que sobrar passa à criatura."],
    ["improved-abjuration", 10, "Abjuração Aprimorada", "Ao conjurar uma magia de abjuração que exija um teste de atributo como parte da conjuração (como Contramágica e Dissipar Magia), você soma o seu bônus de proficiência a esse teste."],
    ["spell-resistance", 14, "Resistência a Magia", "Você tem vantagem em salvaguardas contra magias e resistência a dano causado por magias. As duas defesas aparecem em Resistências e sentidos."],
  ]),
  escola("conjuration", "Escola de Conjuração", "Um mago que invoca objetos e criaturas e se teleporta.", "Conjuração Instruída", "conjuração", [
    ["minor-conjuration", 2, "Conjuração Menor", "Com uma ação, crie um objeto inanimado e não mágico em um espaço desocupado que você veja a até 3 m. Ele tem no máximo 90 cm de lado e 5 kg, tem a forma de algo que você já viu e emite luz fraca em 1,5 m. Some depois de 1 hora, quando você usar esta característica de novo ou se sofrer qualquer dano."],
    ["benign-transposition", 6, "Transposição Benigna", "Com uma ação, teleporte-se até 9 m para um espaço desocupado que você veja, ou troque de lugar com uma criatura Pequena ou Média voluntária a até 9 m. Depois de usar, só pode usar de novo após um descanso longo ou ao conjurar uma magia de conjuração de 1º círculo ou maior (nesse caso, recupere o uso no contador).", [usos("benign-transposition", [6, 1])]],
    ["focused-conjuration", 10, "Conjuração Focada", "Enquanto você se concentra em uma magia de conjuração, o dano que você sofre não quebra a sua concentração."],
    ["durable-summons", 14, "Invocações Duráveis", "Toda criatura que você invocar ou criar com uma magia de conjuração de 1º círculo ou maior recebe 30 PV temporários."],
  ]),
  escola("divination", "Escola de Adivinhação", "Um mago que antevê o futuro e interfere nas rolagens.", "Adivinhação Instruída", "adivinhação", [
    ["portent", 2, "Presságio", "Ao terminar um descanso longo, role 2d20 (no botão, ou registre os resultados dos seus dados físicos) e anote os resultados (veja Presságio Maior, no 14º nível). Antes de uma jogada de ataque, teste de atributo ou salvaguarda feita por você ou por uma criatura que você veja, você pode trocar o resultado dela por um desses dados, uma vez por turno. Você decide antes de a jogada ser feita. Cada dado só pode ser usado uma vez, e os que sobrarem se perdem no próximo descanso longo. Use os botões de rolar ou registrar e, depois, um dado por vez.", [usos("portent", [2, 2], [14, 3])]],
    ["expert-divination", 6, "Adivinhação Especialista", "Ao conjurar uma magia de adivinhação de 2º círculo ou maior usando um espaço de magia, você recupera um espaço já gasto de círculo menor que o do espaço usado. O espaço recuperado pode ser de no máximo 5º círculo."],
    ["third-eye", 10, "O Terceiro Olho", "Com uma ação, escolha um benefício que dura até você terminar um descanso curto ou longo: visão no escuro a 18 m; visão etérea a 18 m; capacidade de ler qualquer idioma escrito; ou enxergar criaturas e objetos invisíveis a até 3 m, na sua linha de visão. Depois de usar, só pode usar de novo após um descanso curto ou longo.", [usos("third-eye", [10, 1])]],
    ["greater-portent", 14, "Presságio Maior", "Você passa a rolar 3d20, em vez de 2d20, para o Presságio."],
  ]),
  escola("enchantment", "Escola de Encantamento", "Um mago que domina e confunde mentes.", "Encantamento Instruído", "encantamento", [
    ["hypnotic-gaze", 2, "Olhar Hipnótico", "Com uma ação, escolha uma criatura que veja ou ouça você a até 1,5 m. Ela faz uma salvaguarda de Sabedoria contra a CD das suas magias; se falhar, fica enfeitiçada por você até o fim do seu próximo turno, com deslocamento 0 e incapacitada, de olhar vidrado. Nos turnos seguintes, você pode usar a ação para manter o efeito por mais um turno. O efeito termina se você se afastar a mais de 1,5 m dela, se ela não puder ver nem ouvir você ou se sofrer dano. Quando o efeito termina, ou se ela passou na salvaguarda, você só pode usá-lo nessa criatura de novo depois de um descanso longo."],
    ["instinctive-charm", 6, "Encanto Instintivo", "Quando uma criatura que você veja a até 9 m faz uma jogada de ataque contra você, use a reação para desviar o ataque, desde que outra criatura esteja ao alcance dele. O atacante faz uma salvaguarda de Sabedoria contra a CD das suas magias; se falhar, deve atacar a criatura mais próxima dele (sem contar você nem ele próprio; se houver empate, ele escolhe). Se passar, você não pode usar esta característica contra ele até um descanso longo. Escolha usar antes de saber se o ataque acerta. Criaturas imunes a enfeitiçar ignoram o efeito."],
    ["split-enchantment", 10, "Encantamento Dividido", "Ao conjurar uma magia de encantamento de 1º círculo ou maior que tenha um só alvo, você pode fazê-la afetar uma segunda criatura."],
    ["alter-memories", 14, "Alterar Memórias", "Ao conjurar uma magia de encantamento para enfeitiçar uma criatura, você faz com que ela não perceba que foi enfeitiçada. Antes de a magia terminar, você pode usar uma ação para tentar fazê-la esquecer parte do tempo em que esteve enfeitiçada: ela faz uma salvaguarda de Inteligência contra a CD das suas magias; se falhar, perde 1 + seu modificador de Carisma horas de memória (mínimo 1), sem passar da duração da magia."],
  ]),
  escola("illusion", "Escola de Ilusão", "Um mago que cria ilusões convincentes e mutáveis.", "Ilusão Instruída", "ilusão", [
    ["improved-minor-illusion", 2, "Ilusão Menor Aprimorada", "Você aprende o truque Ilusão Menor, que não conta no seu limite de truques; se já o conhece, aprende outro truque de mago à sua escolha. Ao conjurar Ilusão Menor, você pode criar som e imagem com a mesma conjuração.", [{ type: "grantSpell", spell: "srd51:spell/minor-illusion", minLevel: 2 }]],
    ["malleable-illusions", 6, "Ilusões Maleáveis", "Com uma ação, você pode mudar a natureza de uma ilusão sua que tenha duração de 1 minuto ou mais e que você veja, desde que a magia ainda esteja ativa."],
    ["illusory-self", 10, "Duplo Ilusório", "Quando uma criatura faz uma jogada de ataque contra você, use a reação para pôr um duplo ilusório entre vocês: o ataque erra automaticamente e a ilusão se desfaz. Depois de usar, só pode usar de novo após um descanso curto ou longo.", [usos("illusory-self", [10, 1])]],
    ["illusory-reality", 14, "Realidade Ilusória", "Com uma ação bônus, escolha um objeto inanimado e não mágico que faça parte de uma ilusão sua: ele se torna real por 1 minuto. O objeto não pode causar dano nem prejudicar diretamente ninguém."],
  ]),
  escola("necromancy", "Escola de Necromancia", "Um mago que manipula a morte e os mortos-vivos.", "Necromancia Instruída", "necromancia", [
    ["grim-harvest", 2, "Colheita Sinistra", "Uma vez por turno, ao matar uma ou mais criaturas com uma magia de 1º círculo ou maior, você recupera PV iguais a 2 × o círculo da magia, ou 3 × se for uma magia de necromancia. Não funciona contra constructos nem mortos-vivos. Use o botão correspondente para aplicar a cura."],
    ["undead-thralls", 6, "Servos Mortos-vivos", "Você acrescenta Animar os Mortos ao seu grimório, se ainda não estiver nele (sem custo de cópia). Ao conjurá-la, pode afetar um cadáver ou pilha de ossos a mais. Os mortos-vivos que você cria com ela têm PV máximos aumentados em um valor igual ao seu nível de mago e somam o seu bônus de proficiência às jogadas de dano com armas.", [{ type: "grantSpellbook", spell: "srd51:spell/animate-dead", minLevel: 6 }]],
    ["inured-to-undeath", 10, "Habituado à Morte", "Você tem resistência a dano necrótico e os seus PV máximos não podem ser reduzidos."],
    ["command-undead", 14, "Comandar Mortos-vivos", "Com uma ação, escolha um morto-vivo que você veja a até 18 m. Ele faz uma salvaguarda de Carisma contra a CD das suas magias; com Inteligência 8 ou mais, tem vantagem. Se passar, você não pode usar esta característica nele de novo. Se falhar, fica amistoso e obedece aos seus comandos até você usá-la de novo; se tiver Inteligência 12 ou mais, repete a salvaguarda ao fim de cada hora até ter sucesso e se libertar."],
  ]),
  escola("transmutation", "Escola de Transmutação", "Um mago que transforma a matéria e o próprio corpo.", "Transmutação Instruída", "transmutação", [
    ["minor-alchemy", 2, "Alquimia Menor", "Você pode alterar temporariamente um objeto não mágico feito inteiramente de madeira, pedra (menos gemas), ferro, cobre ou prata, transformando-o em outro desses materiais. A cada 10 minutos de procedimento, transforma até 30 cm cúbicos de material. Depois de 1 hora, ou se você perder a concentração (como em uma magia), o material volta ao que era."],
    ["transmuters-stone", 6, "Pedra do Transmutador", "Depois de 8 horas de trabalho, você cria uma pedra que guarda magia de transmutação. Quem a carrega ganha um benefício à sua escolha: visão no escuro de 18 m, +3 m de deslocamento, proficiência em salvaguardas de Constituição ou resistência a ácido, frio, fogo, elétrico ou trovejante. Sempre que conjurar uma magia de transmutação de 1º círculo ou maior, você pode trocar o benefício (refaça a escolha na ficha). Criar uma nova pedra destrói a anterior.", [escolher("pedra", 1, PEDRA)]],
    ["shapechanger", 10, "Metamorfo", "Você acrescenta Metamorfose ao seu grimório, se ainda não estiver nele (sem custo de cópia). Pode conjurá-la apenas em si mesmo, para virar uma fera de ND 1 ou menor, sem gastar espaço de magia. Depois de usar assim, só pode usar de novo após um descanso curto ou longo (a conjuração comum, com espaço, continua disponível).", [usos("shapechanger", [10, 1]), { type: "grantSpellbook", spell: "srd51:spell/polymorph", minLevel: 10 }]],
    ["master-transmuter", 14, "Mestre Transmutador", "Com uma ação, consuma a magia guardada na sua pedra para um destes efeitos: Grande Transformação (em 10 minutos, um objeto não mágico de até 1,5 m de lado vira outro objeto não mágico de tamanho e massa parecidos e valor igual ou menor); Panaceia (uma criatura tocada perde maldições, doenças e veneno e recupera todos os PV); Restaurar a Vida (conjura Reviver os Mortos em uma criatura tocada, sem componentes); ou Restaurar a Juventude (uma criatura tocada rejuvenesce 3d10 anos, até um mínimo de 13). A pedra é destruída e só pode ser refeita depois de um descanso longo.", [usos("master-transmuter", [14, 1])]],
  ], PEDRA),
];

type Alvo = { subclasses: { id: string }[]; features: { id: string }[] };
const alvo = dados as unknown as Alvo;
const caracteristica = (id: string) => "srd51:feature/" + id;
for (const s of SUBCLASSES_EXTRA) {
  if (alvo.subclasses.some(x => x.id === "srd51:subclass/" + s.id)) continue;
  alvo.features.push(
    ...s.habilidades.map(([id, , nome, descricao, effects]) => ({ id: caracteristica(id), effects: effects ?? [], en: nome, nome, descricao, data: {} })),
    ...(s.opcoes ?? []).map(([id, nome, descricao, effects]) => ({ id: caracteristica(id), effects: effects ?? [], en: nome, nome, descricao, data: {} })),
  );
  alvo.subclasses.push({
    id: "srd51:subclass/" + s.id, kind: "subclass", parent: "srd51:class/" + s.classe, effects: [], nome: s.nome, descricao: s.descricao,
    data: {
      levels: [...new Set(s.habilidades.map(h => h[1]))].map(level => ({ level, features: s.habilidades.filter(h => h[1] === level).map(h => caracteristica(h[0])) })),
      spells: Object.entries(s.magias ?? {}).flatMap(([nivel, ids]) => ids.map(id => ({ spell: "srd51:spell/" + id, classLevel: Number(nivel) }))),
      expanded: (s.expandidas ?? []).map(id => "srd51:spell/" + id),
    },
  } as { id: string });
}
