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

const escola = (id: string, nome: string, descricao: string, sabio: string, habilidades: Habilidade[]): SubclasseExtra => ({
  id, classe: "wizard", nome, descricao,
  habilidades: [[id + "-savant", 2, "Sábio de " + sabio, `Copiar magias de ${sabio.toLowerCase()} para o grimório custa metade do tempo e do ouro.`], ...habilidades],
});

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
  escola("abjuration", "Escola de Abjuração", "Um mago que domina magias de proteção.", "Abjuração", [
    ["arcane-ward", 2, "Proteção Arcana", "Ao conjurar abjuração de 1º círculo ou maior, cria uma barreira com PV iguais a 2 vezes o nível de mago mais Inteligência, recarregada por novas abjurações."],
    ["projected-ward", 6, "Proteção Projetada", "Reação: sua barreira absorve o dano de um aliado a até 9 m."],
    ["improved-abjuration", 10, "Abjuração Aprimorada", "Soma a proficiência aos testes de atributo de magias de abjuração."],
    ["spell-resistance", 14, "Resistência a Magia", "Vantagem em salvaguardas contra magias e resistência ao dano delas."],
  ]),
  escola("conjuration", "Escola de Conjuração", "Um mago que invoca objetos e criaturas e se teleporta.", "Conjuração", [
    ["minor-conjuration", 2, "Conjuração Menor", "Com uma ação, cria um pequeno objeto não mágico por até 1 hora."],
    ["benign-transposition", 6, "Transposição Benigna", "Com uma ação, teleporte-se até 9 m ou troque de lugar com um aliado voluntário."],
    ["focused-conjuration", 10, "Conjuração Focada", "O dano não quebra sua concentração em magias de conjuração."],
    ["durable-summons", 14, "Invocações Duráveis", "Criaturas que você conjura ganham 30 PV temporários."],
  ]),
  escola("divination", "Escola de Adivinhação", "Um mago que antevê o futuro e interfere nas rolagens.", "Adivinhação", [
    ["portent", 2, "Presságio", "Após um descanso longo, role d20 e guarde: 2 resultados (3 no 14º) para substituir jogadas que você veja.", [usos("portent", [2, 2], [14, 3])]],
    ["expert-divination", 6, "Adivinhação Especialista", "Ao conjurar adivinhação de 2º círculo ou maior, recupera um espaço de círculo menor, até o 5º."],
    ["third-eye", 10, "O Terceiro Olho", "Com uma ação, ganhe visão no escuro, visão etérea, leitura de idiomas ou ver invisibilidade até descansar."],
    ["greater-portent", 14, "Presságio Maior", "O Presságio passa a guardar três resultados."],
  ]),
  escola("enchantment", "Escola de Encantamento", "Um mago que domina e confunde mentes.", "Encantamento", [
    ["hypnotic-gaze", 2, "Olhar Hipnótico", "Com uma ação, prenda uma criatura a até 1,5 m: salvaguarda de Sabedoria ou fica enfeitiçada e incapacitada."],
    ["instinctive-charm", 6, "Encanto Instintivo", "Reação: desvie o ataque para outra criatura (Sabedoria)."],
    ["split-enchantment", 10, "Encantamento Dividido", "Um encantamento de um só alvo pode ter dois."],
    ["alter-memories", 14, "Alterar Memórias", "O alvo enfeitiçado pode não perceber o efeito e esquecer parte do que viveu."],
  ]),
  escola("illusion", "Escola de Ilusão", "Um mago que cria ilusões convincentes e mutáveis.", "Ilusão", [
    ["improved-minor-illusion", 2, "Ilusão Menor Aprimorada", "Aprende Ilusão Menor e cria som e imagem na mesma conjuração.", [{ type: "grantSpell", spell: "srd51:spell/minor-illusion", minLevel: 2 }]],
    ["malleable-illusions", 6, "Ilusões Maleáveis", "Com uma ação, altere uma ilusão sua que dure 1 minuto ou mais."],
    ["illusory-self", 10, "Duplo Ilusório", "Reação: um ataque contra você erra. Uma vez por descanso curto.", [usos("illusory-self", [10, 1])]],
    ["illusory-reality", 14, "Realidade Ilusória", "Torne real por 1 minuto um objeto de uma ilusão sua."],
  ]),
  escola("necromancy", "Escola de Necromancia", "Um mago que manipula a morte e os mortos-vivos.", "Necromancia", [
    ["grim-harvest", 2, "Colheita Sombria", "Ao matar com magia de 1º círculo ou maior, recupera 2 vezes o círculo em PV (3 vezes se for de necromancia)."],
    ["undead-thralls", 6, "Servos Mortos-vivos", "Animar os Mortos afeta um alvo a mais; seus mortos-vivos ganham PV e dano extras."],
    ["inured-to-undeath", 10, "Habituado à Morte", "Resistência a dano necrótico; seu PV máximo não pode ser reduzido."],
    ["command-undead", 14, "Comandar Mortos-vivos", "Com uma ação, domine um morto-vivo a até 18 m (Carisma)."],
  ]),
  escola("transmutation", "Escola de Transmutação", "Um mago que transforma a matéria e o próprio corpo.", "Transmutação", [
    ["minor-alchemy", 2, "Alquimia Menor", "Transforma por até 1 hora a matéria de um objeto (madeira, pedra, ferro, cobre ou prata)."],
    ["transmuters-stone", 6, "Pedra do Transmutador", "Cria uma pedra que dá visão no escuro, +3 m de deslocamento, proficiência em salvaguardas de Constituição ou resistência a um elemento."],
    ["shapechanger", 10, "Metamorfo", "Conjura Metamorfose em si, para uma fera de ND 1 ou menor, sem gastar espaço. Uma vez por descanso curto."],
    ["master-transmuter", 14, "Mestre Transmutador", "Consome a pedra para um grande efeito: transformação, cura, ressurreição ou juventude."],
  ]),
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
