// Habilidades de classe ACIONÁVEIS (D&D 5e, 2014): cada ação consome o recurso correto, rola o que a regra manda e registra o efeito.
// Funções puras sobre o rascunho; os PV continuam mudando só pela operação vital (por isso `cura` volta separada do rascunho).
import { itemParaRegras } from "../catalogue/srd-2014-items";
import { nivelNaClasse, niveisPorClasse } from "../criador/classes-do-personagem";
import type { CharacterDraft, CharacterSheet } from "../rules/character-domain";
import { bonusProficiencia, modificador } from "./regrasFicha";
import { comEstado, lerEstadoJogo, registrarMovimento } from "./estadoJogo";

export type Aleatorio = () => number;
export type TipoDeAcao = "acao" | "bonus" | "reacao" | "livre" | "especial";
export type AcaoDeClasse = {
  id: string; nome: string; tipo: TipoDeAcao; recurso?: string; custo?: number; descricao: string;
  /** Pede um número (Cura pelas Mãos: pontos gastos). */ pedeValor?: { rotulo: string; max: number };
  /** Fúria ativa: esta ação encerra o efeito. */ encerra?: boolean;
};
export type Resultado = { ok: true; draft: CharacterDraft; texto: string; cura?: number } | { ok: false; motivo: string };

const rolar = (lados: number, a: Aleatorio) => Math.floor(a() * lados) + 1;
const rolarDados = (qtd: number, lados: number, a: Aleatorio) => Array.from({ length: qtd }, () => rolar(lados, a));
const soma = (v: number[]) => v.reduce((s, n) => s + n, 0);
const restam = (sheet: CharacterSheet, id: string) => sheet.resources[id]?.remaining ?? 0;
const gastar = (d: CharacterDraft, id: string, n: number): CharacterDraft => ({ ...d, spentResources: { ...d.spentResources, [id]: (d.spentResources[id] ?? 0) + n } });
const devolver = (d: CharacterDraft, id: string, n: number): CharacterDraft => {
  const atual = Math.max(0, (d.spentResources[id] ?? 0) - n), r = { ...d.spentResources };
  if (atual === 0) delete r[id]; else r[id] = atual;
  return { ...d, spentResources: r };
};
const notar = (d: CharacterDraft, texto: string) => registrarMovimento(d, texto);

/** Botões dos domínios de clérigo: o identificador é o da característica, então cartão, tipo e recurso nunca se duplicam. */
const OPCOES_DE_DOMINIO: [feature: string, nome: string, tipo: AcaoDeClasse["tipo"], descricao: string][] = [
  ["warding-flare", "Clarão Protetor", "reacao", "Impõe desvantagem no ataque de quem você vê a até 9 m."],
  ["war-priest", "Sacerdote da Guerra", "bonus", "Um ataque com arma como ação bônus, depois da ação Atacar."],
  ["channel-divinity-knowledge-of-the-ages", "Saber das Eras", "acao", "Proficiência em uma perícia ou ferramenta por 10 minutos."],
  ["channel-divinity-read-thoughts", "Ler Pensamentos", "acao", "Salvaguarda de Sabedoria; lê os pensamentos superficiais por 1 minuto."],
  ["channel-divinity-radiance-of-the-dawn", "Radiância do Amanhecer", "acao", "Dano radiante em área; Constituição para metade."],
  ["channel-divinity-charm-animals-and-plants", "Encantar Animais e Plantas", "acao", "Salvaguarda de Sabedoria ou ficam enfeitiçados por 1 minuto."],
  ["channel-divinity-invoke-duplicity", "Invocar Duplicidade", "acao", "Ilusão sua por 1 minuto (concentração)."],
  ["channel-divinity-cloak-of-shadows", "Manto de Sombras", "acao", "Invisível até o fim do próximo turno."],
  ["channel-divinity-guided-strike", "Golpe Guiado", "livre", "+10 na jogada de ataque."],
  ["channel-divinity-war-gods-blessing", "Bênção do Deus da Guerra", "reacao", "+10 no ataque de um aliado a até 9 m."],
];
/** O recurso de Canalizar Divindade aparece com um dos dois nomes, conforme a classe. */
const idCanalizar = (sheet: CharacterSheet) => (sheet.resources["channel-divinity"] ? "channel-divinity" : "channelDivinityCharges");
/** Custo em pontos de feitiçaria de criar um espaço de magia (SRD): círculo 1 a 5. */
export const CUSTO_ESPACO: Record<number, number> = { 1: 2, 2: 3, 3: 5, 4: 6, 5: 7 };

/** As ações que a ficha oferece, só as que o personagem tem (classe e nível). */
export function acoesDeClasse(draft: CharacterDraft, sheet: CharacterSheet): AcaoDeClasse[] {
  // multiclasse: cada classe oferece as ações do próprio nível; ações iguais (Canalizar Divindade) aparecem uma vez
  return [...new Map(niveisPorClasse(draft).flatMap(x => acoesDaClasse(draft, sheet, x.classId, x.level)).map(x => [x.id, x])).values()];
}
function acoesDaClasse(draft: CharacterDraft, sheet: CharacterSheet, c: string, n: number): AcaoDeClasse[] {
  const tem = (id: string) => !!sheet.resources[id];
  const a: AcaoDeClasse[] = [];
  if (c === "fighter") {
    if (tem("second-wind")) a.push({ id: "retomar-folego", nome: "Retomar o Fôlego", tipo: "bonus", recurso: "second-wind", custo: 1, descricao: `Recupera 1d10 + ${n} PV.` });
    if (tem("actionSurges")) a.push({ id: "surto-de-acao", nome: "Surto de Ação", tipo: "livre", recurso: "actionSurges", custo: 1, descricao: "Uma ação adicional neste turno (a ação Usar Magia não repete magia)." });
    if (tem("indomitableUses")) a.push({ id: "indomavel", nome: "Indomável", tipo: "livre", recurso: "indomitableUses", custo: 1, descricao: `Repete uma salvaguarda que falhou, com bônus de ${n}.` });
  }
  if (c === "monk" && tem("kiPoints") && n >= 2) {
    a.push({ id: "rajada-de-golpes", nome: "Rajada de Golpes", tipo: "bonus", recurso: "kiPoints", custo: 1, descricao: "Depois da ação Atacar: dois ataques desarmados como ação bônus." });
    a.push({ id: "defesa-paciente", nome: "Defesa Paciente", tipo: "bonus", recurso: "kiPoints", custo: 1, descricao: "Ação Esquivar como ação bônus." });
    a.push({ id: "passo-do-vento", nome: "Passo do Vento", tipo: "bonus", recurso: "kiPoints", custo: 1, descricao: "Desengajar ou Correr como ação bônus; o salto dobra." });
    if (n >= 5) a.push({ id: "ataque-atordoante", nome: "Ataque Atordoante", tipo: "livre", recurso: "kiPoints", custo: 1, descricao: "Ao acertar com arma de monge: o alvo faz salvaguarda de Constituição (CD de Chi) ou fica atordoado até o fim do seu próximo turno." });
  }
  if (c === "barbarian" && tem("rageCount")) {
    const ativa = lerEstadoJogo(draft).furia;
    if (ativa) a.push({ id: "encerrar-furia", nome: "Encerrar Fúria", tipo: "livre", descricao: "Termina a Fúria (também acaba se você não atacar nem sofrer dano, ou ficar inconsciente).", encerra: true });
    else a.push({ id: "furia", nome: "Fúria", tipo: "bonus", recurso: "rageCount", custo: 1, descricao: "Vantagem em testes e salvaguardas de Força, bônus de dano e resistência a dano contundente, cortante e perfurante, por 1 minuto." });
  }
  if (c === "paladin") {
    if (tem("divine-sense")) a.push({ id: "sentido-divino", nome: "Sentido Divino", tipo: "acao", recurso: "divine-sense", custo: 1,
      descricao: "Até o fim do próximo turno, detecta celestiais, ínferos, mortos-vivos e lugares ou objetos consagrados ou profanados a até 18 m. Cobertura total impede detectar criaturas." });
    if (tem("lay-on-hands")) a.push({ id: "imposicao-das-maos", nome: "Cura pelas Mãos", tipo: "acao", recurso: "lay-on-hands", descricao: "Gasta pontos da reserva para curar a mesma quantidade de PV (5 pontos curam uma doença ou veneno).", pedeValor: { rotulo: "Pontos a gastar", max: restam(sheet, "lay-on-hands") } });
    if (n >= 2) a.push({ id: "golpe-divino", nome: "Golpe Divino", tipo: "livre", descricao: "Ao acertar um ataque corpo a corpo com arma: gasta um espaço de magia e causa 2d8 de dano radiante (+1d8 por círculo acima do 1º, até 5d8; +1d8 contra morto-vivo ou ínfero; crítico dobra os dados).", pedeValor: { rotulo: "Círculo do espaço", max: 5 } });
    // as opções do juramento gastam o mesmo uso de Canalizar Divindade
    if (tem("channel-divinity") && sheet.features.some(f => f.endsWith("/channel-divinity-sacred-weapon"))) {
      if (lerEstadoJogo(draft).armaSagrada) a.push({ id: "encerrar-arma-sagrada", nome: "Encerrar Arma Sagrada", tipo: "livre", descricao: "Termina o efeito de Arma Sagrada.", encerra: true });
      else a.push({ id: "arma-sagrada", nome: "Arma Sagrada", tipo: "acao", recurso: "channel-divinity", custo: 1, descricao: "Por 1 minuto, uma arma que você empunha soma o seu modificador de Carisma (mínimo +1) às jogadas de ataque e emite luz." });
      a.push({ id: "expulsar-o-profano", nome: "Expulsar o Profano", tipo: "acao", recurso: "channel-divinity", custo: 1, descricao: "Ínferos e mortos-vivos a até 9 m fazem uma salvaguarda de Sabedoria ou ficam expulsos por 1 minuto ou até sofrerem dano." });
    } else if (tem("channel-divinity")) a.push({ id: "canalizar-divindade", nome: "Canalizar Divindade", tipo: "acao", recurso: "channel-divinity", custo: 1, descricao: "Usa a opção do juramento (consulte a subclasse)." });
  }
  if (c === "cleric" && sheet.features.some(f => f.endsWith("/channel-divinity-preserve-life"))) a.push({ id: "preservar-a-vida", nome: "Preservar a Vida", tipo: "acao", recurso: idCanalizar(sheet), custo: 1, descricao: `Distribui ${5 * n} PV entre criaturas a até 9 m, sem passar da metade do máximo de cada uma.` });
  if (c === "cleric" && (tem("channel-divinity") || tem("channelDivinityCharges"))) a.push({ id: "canalizar-divindade", nome: "Expulsar Mortos-Vivos", tipo: "acao", recurso: idCanalizar(sheet), custo: 1, descricao: `Expulsar Mortos-Vivos (CD de magia) ou a opção do domínio.` });
  if (c === "cleric") for (const [feature, nome, tipo, descricao] of OPCOES_DE_DOMINIO) {
    if (!sheet.features.some(f => f.endsWith("/" + feature))) continue;
    const recurso = feature.startsWith("channel-divinity-") ? idCanalizar(sheet) : feature;
    if (sheet.resources[recurso]) a.push({ id: feature, nome, tipo, recurso, custo: 1, descricao });
  }
  if (c === "cleric" && tem("wrath-of-the-storm")) a.push({ id: "ira-da-tempestade", nome: "Ira da Tempestade", tipo: "reacao", recurso: "wrath-of-the-storm", custo: 1, descricao: "Quem acerta você a até 1,5 m faz salvaguarda de Destreza: 2d8 elétrico ou trovejante, metade se passar." });
  if (c === "cleric" && sheet.features.some(f => f.endsWith("/channel-divinity-destructive-wrath"))) a.push({ id: "ira-destruidora", nome: "Ira Destruidora", tipo: "especial", recurso: idCanalizar(sheet), custo: 1, descricao: "Ao rolar dano elétrico ou trovejante, causa o máximo. Gasta um uso de Canalizar Divindade." });
  if (c === "bard" && tem("bardic-inspiration")) a.push({ id: "inspiracao-de-bardo", nome: "Inspiração de Bardo", tipo: "bonus", recurso: "bardic-inspiration", custo: 1, descricao: "Um aliado a até 18 m ganha o dado de Inspiração por 10 minutos." });
  if (c === "druid" && tem("wild-shape")) a.push({ id: "forma-selvagem", nome: "Forma Selvagem", tipo: "acao", recurso: "wild-shape", custo: 1, descricao: "Assume a forma de uma fera conhecida; PV da fera substituem os seus." });
  if (c === "wizard" && tem("arcane-recovery")) a.push({ id: "recuperacao-arcana", nome: "Recuperação Arcana", tipo: "especial", recurso: "arcane-recovery", custo: 1, descricao: `Num descanso curto, recupera espaços cuja soma de círculos seja até ${Math.ceil(n / 2)} (nenhum de 6º ou mais).` });
  if (c === "sorcerer" && tem("sorceryPoints")) {
    a.push({ id: "espaco-em-pontos", nome: "Converter espaço em pontos", tipo: "bonus", descricao: "Gasta um espaço de magia e ganha pontos iguais ao círculo.", pedeValor: { rotulo: "Círculo do espaço", max: 9 } });
    a.push({ id: "pontos-em-espaco", nome: "Criar espaço de magia", tipo: "bonus", descricao: "Gasta pontos (2, 3, 5, 6, 7) e recupera um espaço de 1º a 5º círculo.", pedeValor: { rotulo: "Círculo do espaço", max: 5 } });
  }
  if (c === "rogue") a.push({ id: "ataque-furtivo", nome: "Ataque Furtivo", tipo: "livre", descricao: "Uma vez por turno, com vantagem ou aliado adjacente ao alvo: rola o dano extra." });
  return a;
}

/** Executa uma ação, conferindo recurso, estado e limites. `valor` só quando a ação pede. */
export function executarAcao(draft: CharacterDraft, sheet: CharacterSheet, id: string, opcoes: { valor?: number; neutralizar?: boolean; aleatorio?: Aleatorio; furtivo?: string; cd?: number; critico?: boolean; maldito?: boolean; armaId?: string } = {}): Resultado {
  const a = opcoes.aleatorio ?? Math.random, acao = acoesDeClasse(draft, sheet).find(x => x.id === id);
  if (!acao) return { ok: false, motivo: "Esta ação não existe para este personagem." };
  if (acao.recurso && acao.custo && restam(sheet, acao.recurso) < acao.custo) return { ok: false, motivo: `Sem usos de ${acao.nome}.` };
  const pago = acao.recurso && acao.custo ? gastar(draft, acao.recurso, acao.custo) : draft;
  const fim = (d: CharacterDraft, texto: string, cura?: number): Resultado => ({ ok: true, draft: notar(d, texto), texto, ...(cura ? { cura } : {}) });
  switch (id) {
    case "retomar-folego": { const r = rolar(10, a), cura = r + nivelNaClasse(draft, "fighter"); return fim(pago, `Retomar o Fôlego: 1d10 (${r}) + ${nivelNaClasse(draft, "fighter")} = ${cura} PV`, cura); }
    case "surto-de-acao": return fim(pago, "Surto de Ação: uma ação adicional");
    case "indomavel": return fim(pago, `Indomável: repete a salvaguarda com +${nivelNaClasse(draft, "fighter")}`);
    case "rajada-de-golpes": return fim(pago, "Rajada de Golpes: 2 ataques desarmados (1 Chi)");
    case "defesa-paciente": return fim(pago, "Defesa Paciente: Esquivar (1 Chi)");
    case "passo-do-vento": return fim(pago, "Passo do Vento: Desengajar ou Correr (1 Chi)");
    case "ataque-atordoante": return fim(pago, `Ataque Atordoante: salvaguarda de Constituição CD ${opcoes.cd ?? "de Chi"} (1 Chi)`);
    case "furia": return fim(comEstado(pago, { furia: true }), "Fúria ativada");
    case "encerrar-furia": return fim(comEstado(draft, { furia: false }), "Fúria encerrada");
    case "canalizar-divindade": return fim(pago, "Canalizar Divindade usada");
    case "preservar-a-vida": return fim(pago, `Preservar a Vida: ${5 * nivelNaClasse(draft, "cleric")} PV para distribuir (Canalizar Divindade)`);
    case "ira-da-tempestade": { const v = rolarDados(2, 8, a); return fim(pago, `Ira da Tempestade: 2d8 [${v.join(", ")}] = ${soma(v)} · Destreza CD ${8 + bonusProficiencia(draft.level) + modificador(sheet.abilities.wis)} para metade`); }
    case "ira-destruidora": return fim(pago, "Ira Destruidora: o dano elétrico ou trovejante desta rolagem é o máximo (Canalizar Divindade)");
    case "sentido-divino": return fim(pago, "Sentido Divino usado");
    case "arma-sagrada": {
      const arma = draft.inventory.find(i => i.id === opcoes.armaId && i.equipped && itemParaRegras(i)?.arma);
      if (!arma) return { ok: false, motivo: "Escolha uma arma equipada." };
      return fim(comEstado(pago, { armaSagrada: true, armaSagradaItem: arma.id }), "Arma Sagrada ativada (Canalizar Divindade)");
    }
    case "encerrar-arma-sagrada": return fim(comEstado(draft, { armaSagrada: false, armaSagradaItem: undefined }), "Arma Sagrada encerrada");
    case "expulsar-o-profano": return fim(pago, `Expulsar o Profano: salvaguarda de Sabedoria CD ${8 + bonusProficiencia(draft.level) + modificador(sheet.abilities.cha)} (Canalizar Divindade)`);
    case "inspiracao-de-bardo": return fim(pago, "Inspiração de Bardo concedida a um aliado");
    case "forma-selvagem": return fim(pago, "Forma Selvagem assumida");
    case "imposicao-das-maos": {
      const n = opcoes.valor ?? 0, resta = restam(sheet, "lay-on-hands");
      if (!Number.isInteger(n) || n < 1) return { ok: false, motivo: "Informe quantos pontos gastar." };
      if (n > resta) return { ok: false, motivo: `A reserva tem só ${resta} pontos.` };
      if (opcoes.neutralizar) return n === 5 ? fim(gastar(draft, "lay-on-hands", 5), "Cura pelas Mãos: neutralizou veneno ou doença (5 pontos)") : { ok: false, motivo: "Neutralizar custa 5 pontos." };
      return fim(gastar(draft, "lay-on-hands", n), `Cura pelas Mãos: ${n} pontos (${n} PV)`, n);
    }
    case "golpe-divino": {
      const c = opcoes.valor ?? 0, espaco = restam(sheet, `spell-slot-${c}`) < 1 && restam(sheet, `spell-slot-pacto-${c}`) > 0 ? `spell-slot-pacto-${c}` : `spell-slot-${c}`;
      if (!Number.isInteger(c) || c < 1 || c > 5) return { ok: false, motivo: "Escolha um espaço de 1º a 5º círculo." };
      if (restam(sheet, espaco) < 1) return { ok: false, motivo: `Sem espaço de ${c}º círculo disponível.` };
      const dados = (Math.min(5, 1 + c) + (opcoes.maldito ? 1 : 0)) * (opcoes.critico ? 2 : 1), v = rolarDados(dados, 8, a);
      return fim(gastar(draft, espaco, 1), `Golpe Divino (${c}º círculo): ${dados}d8 [${v.join(", ")}] = ${soma(v)} de dano radiante${opcoes.critico ? " · crítico" : ""}`);
    }
    case "ataque-furtivo": {
      const m = /^(\d+)d(\d+)$/.exec(opcoes.furtivo ?? ""); if (!m) return { ok: false, motivo: "Sem dados de Ataque Furtivo neste nível." };
      const v = rolarDados(Number(m[1]), Number(m[2]), a);
      return fim(draft, `Ataque Furtivo: ${m[1]}d${m[2]} [${v.join(", ")}] = ${soma(v)} de dano extra`);
    }
    default: return OPCOES_DE_DOMINIO.some(o => o[0] === id) ? fim(pago, `${acao.nome} usada`) : { ok: false, motivo: "Ação sem automação." };
  }
}

/** Recuperação Arcana: escolhe os círculos recuperados (soma ≤ metade do nível arredondada para cima; nenhum acima do 5º). */
export function recuperacaoArcana(draft: CharacterDraft, sheet: CharacterSheet, circulos: number[]): Resultado {
  if (restam(sheet, "arcane-recovery") < 1) return { ok: false, motivo: "A Recuperação Arcana já foi usada." };
  const limite = Math.ceil(nivelNaClasse(draft, "wizard") / 2);
  if (circulos.length === 0) return { ok: false, motivo: "Escolha ao menos um espaço." };
  if (circulos.some(c => !Number.isInteger(c) || c < 1 || c > 5)) return { ok: false, motivo: "Só espaços de 1º a 5º círculo." };
  if (soma(circulos) > limite) return { ok: false, motivo: `A soma dos círculos passa de ${limite}.` };
  let d = gastar(draft, "arcane-recovery", 1);
  for (const c of circulos) {
    const id = `spell-slot-${c}`;
    if ((d.spentResources[id] ?? 0) < 1) return { ok: false, motivo: `Não há espaço de ${c}º círculo gasto para recuperar.` };
    d = devolver(d, id, 1);
  }
  return { ok: true, draft: notar(d, `Recuperação Arcana: ${circulos.map(c => `${c}º`).join(", ")}`), texto: `Recuperou espaços de ${circulos.map(c => `${c}º`).join(", ")} círculo.` };
}

/** Feiticeiro: converter um espaço gasto-disponível em pontos, ou pontos em espaço (Metamagia flexível). */
export function espacoEmPontos(draft: CharacterDraft, sheet: CharacterSheet, circulo: number): Resultado {
  const id = `spell-slot-${circulo}`, pts = sheet.resources.sorceryPoints;
  if (!pts || pts.maximum == null) return { ok: false, motivo: "Sem pontos de feitiçaria." };
  if (restam(sheet, id) < 1) return { ok: false, motivo: `Sem espaço de ${circulo}º círculo disponível.` };
  const ganho = Math.min(circulo, pts.maximum - pts.remaining!);
  if (ganho <= 0) return { ok: false, motivo: "Os pontos de feitiçaria já estão no máximo." };
  const d = devolver(gastar(draft, id, 1), "sorceryPoints", ganho);
  return { ok: true, draft: notar(d, `Espaço de ${circulo}º em ${ganho} pontos de feitiçaria`), texto: `Ganhou ${ganho} pontos de feitiçaria.` };
}
export function pontosEmEspaco(draft: CharacterDraft, sheet: CharacterSheet, circulo: number): Resultado {
  const custo = CUSTO_ESPACO[circulo], id = `spell-slot-${circulo}`;
  if (!custo) return { ok: false, motivo: "Só se criam espaços de 1º a 5º círculo." };
  if (restam(sheet, "sorceryPoints") < custo) return { ok: false, motivo: `Criar espaço de ${circulo}º custa ${custo} pontos.` };
  if (!sheet.resources[id] || (sheet.resources[id].spent ?? 0) < 1) return { ok: false, motivo: `Não há espaço de ${circulo}º círculo gasto para recuperar.` };
  const d = devolver(gastar(draft, "sorceryPoints", custo), id, 1);
  return { ok: true, draft: notar(d, `${custo} pontos em espaço de ${circulo}º`), texto: `Criou um espaço de ${circulo}º círculo.` };
}

// ------------------------------------------------------------ efeitos ativos e concentração
/** Resistências que a Fúria dá enquanto está ativa. */
export const DEFESAS_DA_FURIA = ["contundente", "cortante", "perfurante"] as const;

/** Concentração única: concentrar numa magia nova encerra a anterior (2014). */
export function concentrarEm(draft: CharacterDraft, magia: string): { draft: CharacterDraft; encerrou: string } {
  const antes = lerEstadoJogo(draft).concentracao;
  const nova = registrarMovimento(comEstado(draft, { concentracao: magia }), antes && antes !== magia ? `Concentração: ${antes} encerrada, ${magia} iniciada` : `Concentração: ${magia}`);
  return { draft: nova, encerrou: antes && antes !== magia ? antes : "" };
}
export const encerrarConcentracao = (draft: CharacterDraft): CharacterDraft => {
  const antes = lerEstadoJogo(draft).concentracao;
  return antes ? registrarMovimento(comEstado(draft, { concentracao: "" }), `Concentração encerrada: ${antes}`) : draft;
};
