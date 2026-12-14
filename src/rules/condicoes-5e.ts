import { textoEditorial } from '../catalogue/editorial';
/** Condições do SRD 5.1 (2014), compartilhadas pelo combate e pela ficha. */
export const CONDICOES_5E = ["Cego", "Enfeitiçado", "Surdo", "Amedrontado", "Agarrado", "Incapacitado", "Invisível", "Paralisado", "Petrificado", "Envenenado", "Caído", "Contido", "Atordoado", "Inconsciente", "Exaustão"];

/** Efeitos completos (SRD 5.1, 2014). Fonte única do Compêndio, da ficha e da Iniciativa. */
const TEXTOS_BASE: Readonly<Record<string, string>> = {
  Agarrado: "O deslocamento da criatura passa a 0 e não recebe bônus de deslocamento. A condição termina se quem agarra ficar incapacitado, ou se um efeito afastar a criatura agarrada do alcance de quem a agarra ou do efeito que a prende.",
  Amedrontado: "A criatura tem desvantagem em testes de habilidade e jogadas de ataque enquanto a fonte do medo estiver na sua linha de visão. Ela não pode se aproximar voluntariamente da fonte do medo.",
  Atordoado: "A criatura está incapacitada, não pode se mover e só fala de maneira hesitante. Falha automaticamente em salvaguardas de Força e Destreza. Ataques contra ela têm vantagem.",
  "Caído": "A criatura só pode se mover rastejando, a menos que se levante; levantar-se custa metade do deslocamento. Ela tem desvantagem em jogadas de ataque. Um ataque contra ela tem vantagem se o atacante estiver a até 1,5 m; caso contrário, tem desvantagem.",
  Cego: "A criatura não enxerga e falha automaticamente em testes de habilidade que exijam visão. Ataques contra ela têm vantagem, e os ataques dela têm desvantagem.",
  Contido: "O deslocamento da criatura passa a 0 e não recebe bônus de deslocamento. Ataques contra ela têm vantagem, e os ataques dela têm desvantagem. Ela tem desvantagem em salvaguardas de Destreza.",
  Surdo: "A criatura não ouve e falha automaticamente em testes de habilidade que exijam audição.",
  "Enfeitiçado": "A criatura não pode atacar quem a enfeitiçou nem escolhê-lo como alvo de habilidades ou efeitos mágicos nocivos. Quem a enfeitiçou tem vantagem em testes de habilidade para interagir socialmente com ela.",
  Envenenado: "A criatura tem desvantagem em jogadas de ataque e testes de habilidade.",
  Incapacitado: "A criatura não pode realizar ações nem reações.",
  Inconsciente: "A criatura está incapacitada, não pode se mover nem falar e não percebe o que acontece ao redor. Larga o que estiver segurando e cai. Falha automaticamente em salvaguardas de Força e Destreza. Ataques contra ela têm vantagem, e um ataque que acerte é crítico se o atacante estiver a até 1,5 m.",
  "Invisível": "A criatura não pode ser vista sem magia ou um sentido especial; para se esconder, conta como totalmente obscurecida, mas pode ser localizada por ruídos ou rastros. Ataques contra ela têm desvantagem, e os ataques dela têm vantagem.",
  Paralisado: "A criatura está incapacitada e não pode se mover nem falar. Falha automaticamente em salvaguardas de Força e Destreza. Ataques contra ela têm vantagem, e um ataque que acerte é crítico se o atacante estiver a até 1,5 m.",
  Petrificado: "A criatura e o que ela veste ou carrega de não mágico viram uma substância sólida inanimada, como pedra; o peso é multiplicado por dez e ela deixa de envelhecer. Fica incapacitada, não se move nem fala e não percebe o que acontece ao redor. Ataques contra ela têm vantagem. Falha automaticamente em salvaguardas de Força e Destreza. Tem resistência a todo dano e é imune a veneno e doença; um veneno ou doença já presente fica suspenso, sem ser neutralizado.",
  "Exaustão": "Os efeitos se acumulam por nível. 1: desvantagem em testes de habilidade. 2: deslocamento reduzido à metade. 3: desvantagem em jogadas de ataque e salvaguardas. 4: máximo de pontos de vida reduzido à metade. 5: deslocamento reduzido a 0. 6: morte. Terminar um descanso longo reduz a exaustão em 1 nível, desde que a criatura também tenha comido e bebido. Os efeitos terminam quando o nível baixa de 1.",
};
/** Fonte única das condições: o texto revisado (importação editorial) vale em todas as telas. */
export const CONDICOES_TEXTO: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(TEXTOS_BASE).map(([nome, texto]) => [nome, textoEditorial('regras', nome) ?? texto]));

/** Efeitos situacionais de 2014. Duração, CD e dano continuam definidos pela fonte aplicada. */
export const EFEITOS_DE_MESA: Readonly<Record<string, string>> = {
  "Teia de aranha": "Se a teia deixar a criatura Contida, seu deslocamento fica em zero. Ataques contra ela têm vantagem e os dela têm desvantagem, assim como suas salvaguardas de Destreza. Consulte a fonte da teia para saber como escapar ou destruí-la.",
  "Afastar Mortos-Vivos": "A criatura afastada deve tentar se distanciar da fonte e não pode se aproximar voluntariamente a menos de 9 m dela ou usar reações. Na ação, só pode Disparar ou tentar escapar de algo que a impeça de se mover. Se não puder se mover, pode Esquivar. O efeito termina após 1 minuto ou quando ela sofre dano.",
  "Queimando": "Aplique o dano de fogo, o momento em que ele ocorre e a forma de apagar as chamas conforme a fonte. Algumas fontes, como o fogo alquímico, continuam causando dano até as chamas serem apagadas.",
  "Efeito de veneno": "Consulte a fonte para a salvaguarda, o dano, a duração e consequências adicionais. Se ela aplicar Envenenado, a criatura tem desvantagem em jogadas de ataque e testes de atributo enquanto a condição durar.",
};
