/** Efeitos de combate de 2014 além das condições: lista pronta com explicação curta e prazo sugerido (em rodadas de quem sofre o efeito).
 *  Textos próprios, resumindo as regras; a fonte (magia, item, criatura) vale em caso de dúvida. */
export type ModeloDeEfeito = { nome: string; texto: string; /** Prazo sugerido; sem ele, dura até alguém remover. */ rodadas?: number; /** Pede a CD da fonte. */ comCd?: boolean };

export const EFEITOS_PRONTOS: readonly ModeloDeEfeito[] = [
  { nome: "Queimando", texto: "A criatura sofre dano de fogo no início de cada turno dela até as chamas serem apagadas (em geral, com uma ação). Valor do dano e forma de apagar dependem da fonte." },
  { nome: "Teia", texto: "Se a teia deixar a criatura Contida, o deslocamento dela é 0, ataques contra ela têm vantagem e os dela, desvantagem. Ela se solta com um teste de Força (CD da fonte) ou destruindo a teia.", comCd: true },
  { nome: "Bênção", texto: "Até três criaturas somam 1d4 às jogadas de ataque e às salvaguardas. Exige concentração.", rodadas: 10 },
  { nome: "Marca do Caçador", texto: "O conjurador causa 1d6 de dano extra com ataques com arma contra o alvo marcado e tem vantagem em testes de Sabedoria (Percepção ou Sobrevivência) para encontrá-lo. Exige concentração.", rodadas: 60 },
  { nome: "Concentração", texto: "A criatura mantém uma magia. Ao sofrer dano, faz uma salvaguarda de Constituição (CD 10 ou metade do dano, o que for maior) ou perde a magia. Incapacitada ou morta, perde a concentração.", comCd: true },
  { nome: "Afastar Mortos-Vivos", texto: "O morto-vivo se afasta, não chega a menos de 9 m, não usa reações e só pode Disparar ou fugir do que o prende. Termina após 1 minuto ou ao sofrer dano.", rodadas: 10, comCd: true },
  { nome: "Escudo da Fé", texto: "Um escudo de energia dá +2 de CA ao alvo. Exige concentração.", rodadas: 100 },
  { nome: "Perdição", texto: "Até três criaturas subtraem 1d4 das jogadas de ataque e das salvaguardas. Exige concentração.", rodadas: 10, comCd: true },
  { nome: "Lentidão", texto: "Deslocamento à metade, −2 de CA e nas salvaguardas de Destreza, sem reações e só uma ação ou ação bônus por turno.", rodadas: 10, comCd: true },
  { nome: "Acelerado", texto: "Deslocamento dobrado, +2 de CA, vantagem em salvaguardas de Destreza e uma ação extra limitada. Ao terminar, fica sem ação nem movimento por uma rodada. Exige concentração.", rodadas: 10 },
  { nome: "Proteção contra o Bem e o Mal", texto: "Aberrações, celestiais, elementais, fadas, ínferos e mortos-vivos têm desvantagem para atacar o alvo, e ele resiste a enfeitiçar, amedrontar e possessão desses seres. Exige concentração.", rodadas: 100 },
  { nome: "Efeito de veneno", texto: "Consulte a fonte para a salvaguarda, o dano e a duração. Se aplicar Envenenado, a criatura tem desvantagem em ataques e testes de habilidade.", comCd: true },
];
export const EFEITO_PRONTO: Readonly<Record<string, ModeloDeEfeito>> = Object.fromEntries(EFEITOS_PRONTOS.map(m => [m.nome, m]));
