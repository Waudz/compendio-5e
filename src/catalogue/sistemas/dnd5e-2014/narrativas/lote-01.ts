/** Lote 1 (10/12/2026): criaturas mais prováveis em mesa. Complemento narrativo escrito com apoio de IA; não é lore oficial. */
import type { Narrativa } from './index';

const lote: Record<string, Narrativa> = {
  goblin: {
    descricao: 'Pequeno humanoide de pele esverdeada ou amarelada, orelhas pontudas, olhos vivos e dentes afiados. Veste o que consegue saquear: couro remendado, panos sujos e armas pequenas demais para qualquer outro. É ágil, barulhento quando se sente seguro e surpreendentemente silencioso quando pretende emboscar alguém na estrada.',
    habitat: 'Cavernas, florestas, ruínas, colinas, margens de estradas',
    comportamento: 'Covarde em campo aberto e ousado em bando. Prefere emboscadas, armadilhas simples e ataques à distância, e foge assim que a vantagem desaparece. Obedece a quem o assusta mais.',
    alimentacao: 'Come quase tudo: carne de caça, restos, provisões roubadas, fungos de caverna e o que sobrar dos saques.',
    sociedade: 'Vive em tocas apertadas, em grupos liderados pelo mais forte ou pelo mais esperto. A hierarquia muda com frequência, à base de intriga e humilhação. É comum servir a criaturas maiores em troca de proteção.',
    origem: 'Há muitas versões sobre o surgimento dos goblins, e eles próprios contam as mais exageradas. Estudiosos os associam a povos antigos das montanhas, empurrados para as bordas da civilização, onde aprenderam a sobreviver pela astúcia, pelo número e pelo saque.',
    habilidades: {
      'Escapada Ágil': 'Particularmente habilidoso em escapar de um confronto e sumir de vista no meio da luta.',
      'Cimitarra': 'Luta de perto com lâminas curvas, quase sempre velhas e mal cuidadas.',
      'Arco Curto': 'Atira flechas de lugares escondidos e troca de posição logo depois.',
    },
  },
  hobgoblin: {
    descricao: 'Parente maior e disciplinado dos goblins, tem pele alaranjada ou avermelhada, postura ereta e olhar calculista. Usa armadura bem mantida, estandartes e armas padronizadas. Onde aparece um, é provável que haja outros em formação por perto, cumprindo uma ordem com precisão militar.',
    habitat: 'Fortalezas, colinas, florestas, acampamentos militares, ruínas ocupadas',
    comportamento: 'Planeja antes de agir, mantém posições e protege os companheiros de linha. Valoriza honra marcial e obediência, e despreza a desordem. Negocia quando vê ganho estratégico.',
    alimentacao: 'Rações organizadas, carne salgada, grãos e o que for requisitado das terras dominadas.',
    sociedade: 'Organiza-se em legiões e clãs com patentes bem definidas. A promoção vem pelo mérito em batalha. Costuma comandar goblins e bugbears como tropas auxiliares.',
    origem: 'Suas crônicas falam de grandes exércitos e conquistas perdidas. Cada fortaleza hobgoblin se vê como herdeira dessas campanhas e prepara a próxima, convencida de que o mundo pertence a quem sabe se organizar para tomá-lo.',
    habilidades: {
      'Vantagem Marcial': 'Aproveita a presença de um aliado ao lado do inimigo para golpear com muito mais eficácia.',
      'Arco Longo': 'Dispara de longe, em salvas coordenadas.',
      'Espada Longa': 'Maneja a espada com treino de soldado, sem movimentos desperdiçados.',
    },
  },
  bugbear: {
    descricao: 'Goblinoide grande e peludo, de braços longos, focinho achatado e orelhas pontudas. Apesar do tamanho, consegue mover-se sem ruído e esperar muito tempo imóvel. Carrega armas pesadas e troféus de antigas vítimas, e o cheiro costuma denunciá-lo apenas quando já está perto demais.',
    habitat: 'Florestas fechadas, cavernas, ruínas, colinas',
    comportamento: 'Prefere surpreender e esmagar o primeiro alvo antes que ele reaja. É preguiçoso fora da caça, intimida os mais fracos e abandona a luta quando ela deixa de compensar.',
    alimentacao: 'Caça grande e pequena, além de comida tomada de goblins e viajantes.',
    sociedade: 'Vive em bandos pequenos, frequentemente como capanga ou campeão de grupos goblinoides. Respeita força demonstrada, não títulos.',
    habilidades: {
      'Bruto': 'Seus golpes corpo a corpo carregam uma força brutal.',
      'Ataque Surpresa': 'Quem é pego desprevenido sofre um ataque especialmente devastador.',
      'Azagaia': 'Arremessa azagaias ou as usa para estocar de perto.',
      'Maça Estrela': 'Golpeia com uma maça cravejada de pontas.',
    },
  },
  wolf: {
    descricao: 'Canídeo selvagem de pelagem densa, patas longas e olhar atento. Move-se com economia, quase sempre acompanhado, e se comunica por uivos que atravessam vales inteiros. Sozinho costuma evitar pessoas; faminto ou em matilha, pode segui-las por horas antes de decidir se aproximar.',
    habitat: 'Florestas, colinas, campos, montanhas, regiões frias',
    comportamento: 'Caça em matilha, cerca a presa e ataca pelos flancos para derrubá-la. Recua diante de fogo ou de resistência firme.',
    alimentacao: 'Carnívoro: cervos, lebres, rebanhos desprotegidos e carniça.',
    sociedade: 'A matilha é uma família, com um casal à frente. Todos cooperam na caça e no cuidado dos filhotes.',
    habilidades: {
      'Audição e Olfato Aguçados': 'Percebe cheiros e ruídos que passam despercebidos a quase todos.',
      'Táticas de Grupo': 'Fica muito mais perigoso quando um companheiro pressiona o mesmo alvo.',
      'Mordida': 'Morde e puxa, tentando levar a presa ao chão.',
    },
  },
  'dire-wolf': {
    descricao: 'Lobo enorme, do porte de um cavalo pequeno, com pelagem áspera, ombros altos e mandíbulas capazes de partir ossos. Deixa pegadas largas na lama e uivos graves que calam a floresta. Goblins e outras criaturas por vezes o capturam jovem para treiná-lo como montaria.',
    habitat: 'Florestas antigas, colinas, montanhas, regiões frias',
    comportamento: 'Predador confiante, que ataca presas maiores que um lobo comum ousaria. Pode liderar matilhas menores e aceita domadores que se imponham.',
    alimentacao: 'Carnívoro voraz: grandes herbívoros, gado e, quando surge a chance, viajantes.',
    sociedade: 'Caça sozinho, em pares ou à frente de lobos comuns.',
    habilidades: {
      'Audição e Olfato Aguçados': 'Dificilmente alguém se aproxima sem que ele sinta o cheiro ou ouça os passos.',
      'Táticas de Grupo': 'Aproveita a distração causada por aliados para atacar.',
      'Mordida': 'A mordida é forte o bastante para derrubar um adulto.',
    },
  },
  'giant-spider': {
    descricao: 'Aranha do tamanho de um animal de carga, com pernas longas, cerdas escuras e vários olhos que refletem a luz das tochas. Espreita imóvel entre teias espessas, em tetos e fendas. Casulos pendurados e silêncio incomum costumam ser o primeiro sinal de que o lugar tem dona.',
    habitat: 'Cavernas, florestas densas, ruínas, subterrâneos, esgotos',
    comportamento: 'Embosca em vez de perseguir. Prende a vítima na teia, envenena e espera que ela pare de se debater.',
    alimentacao: 'Insetos grandes, animais, goblinoides e aventureiros capturados, guardados em casulos.',
    sociedade: 'Em geral solitária, embora ninhadas possam dividir um mesmo território farto.',
    habilidades: {
      'Escalada de Aranha': 'Anda por paredes e tetos como se fossem chão.',
      'Sentido de Teia': 'Quem toca a teia denuncia a própria posição.',
      'Escalada Aracnídea': 'Atravessa teias sem ficar presa.',
      'Mordida': 'As presas injetam um veneno perigoso, capaz de paralisar uma vítima já enfraquecida.',
      'Teia': 'Lança fios pegajosos que prendem a presa no lugar; o fogo ajuda a destruí-los.',
    },
  },
  'giant-rat': {
    descricao: 'Roedor do porte de um cão, de pelo sujo e falhado, cauda grossa e incisivos amarelos. Surge onde há lixo, água parada e sombra. Um deles raramente vem só: o guincho de um costuma ser respondido por vários outros nas passagens próximas.',
    habitat: 'Esgotos, porões, cavernas, ruínas, pântanos',
    comportamento: 'Arisco quando sozinho, agressivo em número. Rói barreiras, invade estoques e ataca quem dorme.',
    alimentacao: 'Onívoro: grãos, restos, carniça e animais feridos.',
    sociedade: 'Forma colônias numerosas, que crescem depressa quando há comida.',
    habilidades: {
      'Olfato Aguçado': 'Encontra comida e intrusos pelo cheiro, mesmo no escuro.',
      'Táticas de Grupo': 'Atacam com mais precisão quando cercam o mesmo alvo.',
      'Mordida': 'Morde com incisivos capazes de atravessar couro.',
    },
  },
  skeleton: {
    descricao: 'Ossos reunidos e postos de pé por magia necromântica, sem carne, voz ou vontade própria. Restos de armadura e armas enferrujadas pendem do corpo. Move-se com estalos secos e uma persistência mecânica, voltado para o que seu criador ordenou ou, na falta de ordem, para qualquer ser vivo.',
    habitat: 'Tumbas, ruínas, masmorras, campos de batalha antigos',
    comportamento: 'Cumpre a última ordem recebida sem medo nem cansaço. Não negocia, não se distrai e não recua por conta própria.',
    origem: 'Surge quando necromantes ou forças profanas animam restos mortais. Lugares marcados por massacres e sepulturas violadas são conhecidos por erguer seus próprios mortos. O que anda ali não é a pessoa que morreu, apenas a casca que ela deixou.',
    habilidades: {
      'Arco Curto': 'Dispara flechas com mira fria, sem hesitar.',
      'Espada Curta': 'Golpeia de perto com lâminas que muitas vezes carregava em vida.',
    },
  },
  zombie: {
    descricao: 'Cadáver reanimado, de pele acinzentada, olhar vazio e movimentos pesados. Cheira a terra e decomposição. Arrasta-se em direção aos vivos sem pensar em dor ou perigo, e muitas vezes continua se levantando quando já parecia ter sido abatido de vez.',
    habitat: 'Cemitérios, ruínas, pântanos, vilas amaldiçoadas, masmorras',
    comportamento: 'Lento e direto. Segue ordens simples ou avança contra o que se move, sem tática nem autopreservação.',
    origem: 'É obra de necromancia sobre um corpo ainda recente. Curandeiros e sacerdotes ensinam que enterrar e consagrar os mortos protege a comunidade justamente desse destino.',
    habilidades: {
      'Fortitude de Morto-Vivo': 'Às vezes se recusa a cair, voltando a lutar depois de um golpe que deveria tê-lo destruído. Luz sagrada e golpes certeiros evitam isso.',
      'Pancada': 'Golpeia com os braços, usando todo o peso do corpo.',
    },
  },
  ghoul: {
    descricao: 'Morto-vivo curvado e magro, de pele esticada, unhas longas e língua inquieta. Exala o cheiro das sepulturas que revira. Diferente de um zumbi, é rápido, astuto o bastante para esperar no escuro e movido por uma fome que nada consegue saciar.',
    habitat: 'Cemitérios, catacumbas, ruínas, campos de batalha',
    comportamento: 'Ataca em bando, concentra-se em quem fica imóvel e arrasta os caídos para longe.',
    alimentacao: 'Devora carne morta, de preferência humanoide.',
    sociedade: 'Reúne-se em pequenos grupos em torno de uma fonte de cadáveres, sem verdadeira organização.',
    origem: 'Relatos o ligam a pessoas que se entregaram a apetites proibidos, ou a maldições que persistem em necrópoles abandonadas.',
    habilidades: {
      'Mordida': 'Morde com violência, sobretudo quem já não consegue se defender.',
      'Garras': 'O toque das garras pode paralisar. Elfos parecem imunes a isso.',
    },
  },
  bandit: {
    descricao: 'Pessoa que vive de tomar o que é dos outros, de capuz, roupas gastas e armas variadas. Pode ser um camponês arruinado, um desertor ou um criminoso experiente. Costuma vigiar estradas, pontes e passagens estreitas, escolhendo viajantes que pareçam carregar mais do que conseguem proteger.',
    habitat: 'Estradas, florestas, colinas, becos, esconderijos próximos a vilas',
    comportamento: 'Exige antes de atacar quando acredita ter vantagem. Quer lucro, não morte: foge ou se rende quando o assalto custa caro.',
    alimentacao: 'O que compra, caça ou rouba.',
    sociedade: 'Anda em bandos sob um chefe que divide o saque. A lealdade dura enquanto houver ganho.',
    habilidades: {
      'Besta Leve': 'Atira de cobertura para obrigar a vítima a parar.',
      'Cimitarra': 'Parte para o corpo a corpo com lâmina curta e curva.',
    },
  },
  cultist: {
    descricao: 'Devoto de uma força oculta, discreto no dia a dia e transformado quando veste o manto. Carrega símbolos escondidos, marcas ou tatuagens, e repete frases que só os iniciados reconhecem. Pode ser o padeiro, a escriba ou o guarda que parecia inofensivo até a noite do ritual.',
    habitat: 'Cidades, vilas, porões, templos abandonados, ermos',
    comportamento: 'Age em segredo, recruta quem se sente perdido e protege o culto com fervor. Mente com facilidade e aceita grandes riscos pela causa.',
    sociedade: 'Organiza-se em células com graus de iniciação. Os de baixo conhecem poucos nomes, o que dificulta desfazer a rede.',
    habilidades: {
      'Devoção Obscura': 'A fé fanática o torna difícil de encantar ou amedrontar.',
      'Cimitarra': 'Luta com lâminas rituais ou improvisadas.',
    },
  },
  orc: {
    descricao: 'Humanoide robusto, de pele acinzentada ou esverdeada, presas inferiores salientes e músculos marcados por cicatrizes. Veste couro, peles e pedaços de metal. Chega fazendo barulho, avança sem hesitar e trata cada confronto como ocasião de provar o próprio valor.',
    habitat: 'Montanhas, colinas, florestas, cavernas, terras ermas',
    comportamento: 'Direto e agressivo, corre para o combate próximo. Respeita coragem e despreza quem se esconde. Pode aceitar tratos com quem demonstra força.',
    alimentacao: 'Carne de caça, rebanhos e provisões tomadas em incursões.',
    sociedade: 'Vive em clãs liderados por guerreiros e xamãs. Incursões garantem comida e prestígio, e rivalidades entre clãs são frequentes.',
    habilidades: {
      'Agressivo': 'Atravessa o campo com rapidez para alcançar o inimigo.',
      'Machado Grande': 'Desfere golpes pesados de machado.',
      'Azagaia': 'Arremessa azagaias enquanto avança.',
    },
  },
  kobold: {
    descricao: 'Pequeno humanoide escamoso, de focinho alongado, cauda fina e olhos que brilham no escuro. Fala depressa, em tom agudo. Parece frágil, mas conhece cada fresta do próprio covil e prepara o terreno para que invasores nunca lutem onde gostariam.',
    habitat: 'Cavernas, minas, túneis, colinas, covis de dragões',
    comportamento: 'Evita lutas justas. Ataca em grupo, recua por passagens estreitas e leva o inimigo até armadilhas.',
    alimentacao: 'Fungos, insetos, pequenos animais e restos.',
    sociedade: 'Vive em comunidades cooperativas, onde cada um tem uma tarefa. Muitos veneram dragões e se orgulham de servi-los.',
    origem: 'Os kobolds contam que descendem de dragões, e levam isso muito a sério. Verdade ou não, a crença explica a devoção com que guardam tesouros alheios.',
    habilidades: {
      'Táticas de Grupo': 'Muito mais certeiros quando um companheiro distrai o alvo.',
      'Sensibilidade à Luz Solar': 'A luz forte do sol os atrapalha.',
      'Adaga': 'Estoca de perto com lâminas pequenas.',
      'Funda': 'Arremessa pedras com funda, à distância.',
    },
  },
};
export default lote;
