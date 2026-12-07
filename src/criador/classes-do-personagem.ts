/** Classes do personagem. `draft.level` é sempre o nível TOTAL; `draft.classId` é a classe inicial; `draft.classesPorNivel` diz em que classe
 *  cada nível foi ganho (ausente = classe única, como nas fichas antigas). Cada classe vira uma "visão" de classe única, que o motor de regras
 *  calcula como sempre; `regras-2014` soma os resultados pelas regras de multiclasse. */
import type { CharacterDraft } from "../rules/character-domain";

export type NivelDeClasse = { classId: string; level: number };
/** Escolhas cujo identificador é igual em todas as classes: nas classes seguintes levam o prefixo `mc:<classe>:`. */
export const escolhaGenerica = (id: string) => id === "subclass" || id === "cantrips" || id === "spells-known" || id === "spells-prepared" || id.startsWith("spellbook-level-");
export const prefixoDaClasse = (classId: string) => `mc:${classId}:`;
export const semPrefixo = (id: string) => id.replace(/^mc:[a-z]+:/, "");

type Visao = CharacterDraft & { niveisDeOrigem?: NivelDeClasse[] };

/** Classe de cada nível, do 1º ao atual. */
export function classesPorNivel(d: CharacterDraft): string[] {
  const guardadas = d.classesPorNivel?.[0] === d.classId ? d.classesPorNivel : [];
  return Array.from({ length: Math.max(0, d.level) }, (_, i) => guardadas[i] ?? d.classId);
}
/** Classes e níveis, na ordem em que foram obtidas (a inicial primeiro). */
export function niveisPorClasse(d: CharacterDraft): NivelDeClasse[] {
  const r: NivelDeClasse[] = [];
  for (const classId of classesPorNivel(d)) { const x = r.find(c => c.classId === classId); if (x) x.level++; else r.push({ classId, level: 1 }); }
  return r;
}
export const ehMulticlasse = (d: CharacterDraft) => !!d.classesPorNivel && classesPorNivel(d).some(c => c !== d.classId);
export const nivelNaClasse = (d: CharacterDraft, classId: string) => classesPorNivel(d).filter(c => c === classId).length;

/** Uma ficha de classe única para cada classe do personagem. */
export function visoes(d: CharacterDraft): CharacterDraft[] {
  const origem = niveisPorClasse(d), comuns = d.decisions.filter(x => !x.id.startsWith("mc:"));
  return origem.map(({ classId, level }): Visao => {
    const p = prefixoDaClasse(classId);
    const decisions = classId === d.classId ? comuns
      : [...comuns.filter(x => !escolhaGenerica(x.id)), ...d.decisions.filter(x => x.id.startsWith(p)).map(x => ({ ...x, id: x.id.slice(p.length) }))];
    return { ...d, classId, level, decisions, classesPorNivel: undefined, hpRolls: undefined, niveisDeOrigem: origem };
  });
}
/** Níveis usados pelas Melhorias de Atributo: os de todas as classes, mesmo dentro de uma visão. */
export const niveisParaAtributos = (d: CharacterDraft): NivelDeClasse[] => (d as Visao).niveisDeOrigem ?? niveisPorClasse(d);
