/** Regras de multiclasse do D&D 2014 (SRD 5.1), funções puras. Recebem a lista de níveis por classe; não dependem de interface nem de armazenamento.
 *  A integração com a ficha (persistência de `classes` no rascunho, escolhas no Subir de nível) usa estas funções. */
import type { Ability } from "../rules/character-build-pilot";
import { classes2014 } from "./regras-2014";

import type { NivelDeClasse } from "./classes-do-personagem";
export type { NivelDeClasse };
export type Atributos = Record<Ability, number>;

export const nivelTotal = (classes: readonly NivelDeClasse[]) => classes.reduce((s, c) => s + c.level, 0);
/** Bônus de proficiência pelo nível TOTAL, não pelo de uma classe. */
export const bonusDeProficiencia = (total: number) => 2 + Math.floor((Math.max(1, total) - 1) / 4);

/** Pré-requisitos de atributo (13): `todos` exige todos; `algum`, ao menos um. */
const PRE: Record<string, { todos?: Ability[]; algum?: Ability[] }> = {
  barbarian: { todos: ["str"] }, bard: { todos: ["cha"] }, cleric: { todos: ["wis"] }, druid: { todos: ["wis"] }, fighter: { algum: ["str", "dex"] },
  monk: { todos: ["dex", "wis"] }, paladin: { todos: ["str", "cha"] }, ranger: { todos: ["dex", "wis"] }, rogue: { todos: ["dex"] },
  sorcerer: { todos: ["cha"] }, warlock: { todos: ["cha"] }, wizard: { todos: ["int"] },
};
const SIGLA: Record<Ability, string> = { str: "Força", dex: "Destreza", con: "Constituição", int: "Inteligência", wis: "Sabedoria", cha: "Carisma" };
const curto = (id: string) => id.split("/").at(-1)!;

/** Para entrar numa classe é preciso cumprir o pré-requisito dela E o de todas as classes que já se tem (SRD 5.1). */
export function prerequisitosDeMulticlasse(atributos: Atributos, atuais: readonly string[], nova: string): { ok: boolean; faltam: string[] } {
  const faltam: string[] = [];
  for (const id of [...new Set([...atuais, nova].map(curto))]) {
    const p = PRE[id]; if (!p) continue;
    for (const a of p.todos ?? []) if (atributos[a] < 13) faltam.push(`${SIGLA[a]} 13 (${id})`);
    if (p.algum && !p.algum.some(a => atributos[a] >= 13)) faltam.push(`${p.algum.map(a => `${SIGLA[a]} 13`).join(" ou ")} (${id})`);
  }
  return { ok: faltam.length === 0, faltam };
}

/** Proficiências ganhas ao entrar numa classe como NÃO primeira (tabela do SRD 5.1). */
export type ProficienciasAoEntrar = { armaduras: string[]; armas: string[]; ferramentas: string[]; pericias: number };
const LEVE = "armadura leve", MEDIA = "armadura média", ESCUDO = "escudos", SIMPLES = "armas simples", MARCIAL = "armas marciais";
export const PROFICIENCIAS_AO_ENTRAR: Record<string, ProficienciasAoEntrar> = {
  barbarian: { armaduras: [ESCUDO], armas: [SIMPLES, MARCIAL], ferramentas: [], pericias: 0 },
  bard: { armaduras: [LEVE], armas: [], ferramentas: ["um instrumento musical"], pericias: 1 },
  cleric: { armaduras: [LEVE, MEDIA, ESCUDO], armas: [], ferramentas: [], pericias: 0 },
  druid: { armaduras: [LEVE, MEDIA, ESCUDO], armas: [], ferramentas: [], pericias: 0 },
  fighter: { armaduras: [LEVE, MEDIA, ESCUDO], armas: [SIMPLES, MARCIAL], ferramentas: [], pericias: 0 },
  monk: { armaduras: [], armas: [SIMPLES, "espadas curtas"], ferramentas: [], pericias: 0 },
  paladin: { armaduras: [LEVE, MEDIA, ESCUDO], armas: [SIMPLES, MARCIAL], ferramentas: [], pericias: 0 },
  ranger: { armaduras: [LEVE, MEDIA, ESCUDO], armas: [SIMPLES, MARCIAL], ferramentas: [], pericias: 1 },
  rogue: { armaduras: [LEVE], armas: [], ferramentas: ["ferramentas de ladrão"], pericias: 1 },
  sorcerer: { armaduras: [], armas: [], ferramentas: [], pericias: 0 },
  warlock: { armaduras: [LEVE], armas: [SIMPLES], ferramentas: [], pericias: 0 },
  wizard: { armaduras: [], armas: [], ferramentas: [], pericias: 0 },
};
export const proficienciasAoEntrar = (classId: string, primeira: boolean): ProficienciasAoEntrar =>
  primeira ? { armaduras: [], armas: [], ferramentas: [], pericias: 0 } : PROFICIENCIAS_AO_ENTRAR[curto(classId)] ?? { armaduras: [], armas: [], ferramentas: [], pericias: 0 };

// ------------------------------------------------------------------------------------------------ conjuração
const COMPLETOS = new Set(["bard", "cleric", "druid", "sorcerer", "wizard"]);
const METADE = new Set(["paladin", "ranger"]);
/** Nível de conjurador para a tabela compartilhada: completos somam tudo, paladino e patrulheiro metade (para baixo), bruxo não entra (Magia de Pacto à parte).
 *  `terco`: níveis de Cavaleiro Místico/Trapaceiro Arcano, que somam um terço (para baixo). */
export function nivelDeConjurador(classes: readonly NivelDeClasse[], terco: readonly string[] = []): number {
  let n = 0;
  for (const c of classes) {
    const id = curto(c.classId);
    if (COMPLETOS.has(id)) n += c.level; else if (METADE.has(id)) n += Math.floor(c.level / 2); else if (terco.includes(id)) n += Math.floor(c.level / 3);
  }
  return n;
}
/** Espaços por círculo (1º ao 9º), por nível de conjurador de 1 a 20. */
export const ESPACOS_COMPARTILHADOS: number[][] = [
  [2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1],
];
/** Magia de Pacto do bruxo: quantidade de espaços e o círculo deles, que NÃO se misturam aos espaços compartilhados. */
export function magiaDePacto(nivelDeBruxo: number): { espacos: number; circulo: number } | null {
  if (nivelDeBruxo < 1) return null;
  const n = Math.min(20, nivelDeBruxo);
  return { espacos: n === 1 ? 1 : n >= 17 ? 4 : n >= 11 ? 3 : 2, circulo: n >= 9 ? 5 : n >= 7 ? 4 : n >= 5 ? 3 : n >= 3 ? 2 : 1 };
}
export function espacosDeMagia(classes: readonly NivelDeClasse[], terco: readonly string[] = []): { compartilhados: number[]; pacto: { espacos: number; circulo: number } | null } {
  const conj = Math.min(20, nivelDeConjurador(classes, terco));
  const bruxo = classes.filter(c => curto(c.classId) === "warlock").reduce((s, c) => s + c.level, 0);
  return { compartilhados: conj >= 1 ? ESPACOS_COMPARTILHADOS[conj - 1] : [], pacto: magiaDePacto(bruxo) };
}

// ------------------------------------------------------------------------------------------------ PV e dados de vida
const dadoDe = (classId: string) => classes2014.find(c => curto(c.id) === curto(classId))?.data.hitDie ?? 8;
/** Dados de vida disponíveis, por tipo de dado, somando as classes (cada classe usa o seu dado). */
export function dadosDeVida(classes: readonly NivelDeClasse[]): Record<number, number> {
  const r: Record<number, number> = {};
  for (const c of classes) { const d = dadoDe(c.classId); r[d] = (r[d] ?? 0) + c.level; }
  return r;
}
/** PV ganhos ao subir um nível na classe: média fixa (metade do dado + 1) ou valor rolado, mais Constituição, no mínimo 1. O 1º nível de TODO o personagem vale o dado máximo. */
export function pvAoSubir(classId: string, modCon: number, opcao: { primeiroNivelDoPersonagem?: boolean; rolado?: number } = {}): number {
  const dado = dadoDe(classId), base = opcao.primeiroNivelDoPersonagem ? dado : opcao.rolado ?? Math.floor(dado / 2) + 1;
  return Math.max(1, base + modCon);
}

// ------------------------------------------------------------------------------------------------ características que não se somam
/** Ataques por ação Atacar: Ataque Extra de classes diferentes NÃO se acumula; vale o maior (o guerreiro tem 3 no 11º e 4 no 20º). */
export function ataquesPorAcao(classes: readonly NivelDeClasse[]): number {
  let melhor = 1;
  for (const c of classes) {
    const id = curto(c.classId);
    const n = id === "fighter" ? (c.level >= 20 ? 4 : c.level >= 11 ? 3 : c.level >= 5 ? 2 : 1) : ["barbarian", "monk", "paladin", "ranger"].includes(id) ? (c.level >= 5 ? 2 : 1) : 1;
    melhor = Math.max(melhor, n);
  }
  return melhor;
}
/** CA sem armadura: Defesa sem Armadura do bárbaro e do monge não se combinam; vale a melhor, e só sem armadura (e sem escudo, no caso do monge). */
export function caSemArmadura(classes: readonly NivelDeClasse[], a: Atributos, comEscudo = false): number {
  const mod = (v: number) => Math.floor((v - 10) / 2), ids = classes.map(c => curto(c.classId));
  let ca = 10 + mod(a.dex);
  if (ids.includes("barbarian")) ca = Math.max(ca, 10 + mod(a.dex) + mod(a.con));
  if (ids.includes("monk") && !comEscudo) ca = Math.max(ca, 10 + mod(a.dex) + mod(a.wis));
  return ca;
}
