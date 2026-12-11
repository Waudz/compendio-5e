// Subclasses cadastradas pela mesa (de outros suplementos ou caseiras). Ficam guardadas na própria ficha, que é a fonte; aqui só
// entram no catálogo em memória para o motor, a evolução e a ficha as tratarem como qualquer outra.
import type { CharacterDraft } from "../rules/character-domain";
import dados from "./data/character-2014.json";

export type SubclassePropria = {
  /** `propria-xxxxxxxx` */ id: string; classe: string; nome: string; descricao: string;
  habilidades: { nivel: number; nome: string; descricao: string }[];
};
type Registro = { id: string };
const alvo = dados as unknown as { subclasses: Registro[]; features: Registro[] };
const registradas = new WeakSet<SubclassePropria>();

export const ehSubclassePropria = (id: string) => /(^|\/)propria-/.test(id);
export const novoIdDeSubclasse = () => "propria-" + crypto.randomUUID().slice(0, 8);

/** `nivelDaClasse`: nível em que a classe escolhe a subclasse; características abaixo dele são dadas nele. */
export function registrarSubclassesProprias(d: Pick<CharacterDraft, "subclassesProprias">, nivelDaClasse: (classe: string) => number) {
  for (const s of d.subclassesProprias ?? []) {
    if (registradas.has(s)) continue;
    registradas.add(s);
    const id = "srd51:subclass/" + s.id, prefixo = "srd51:feature/" + s.id + "-";
    for (let i = alvo.subclasses.length - 1; i >= 0; i--) if (alvo.subclasses[i]!.id === id) alvo.subclasses.splice(i, 1);
    for (let i = alvo.features.length - 1; i >= 0; i--) if (alvo.features[i]!.id.startsWith(prefixo)) alvo.features.splice(i, 1);
    const minimo = nivelDaClasse(s.classe);
    const lista = s.habilidades.map((h, i) => ({ ...h, id: prefixo + i, nivel: Math.max(minimo, h.nivel) }));
    alvo.features.push(...lista.map(h => ({ id: h.id, effects: [], en: h.nome, nome: h.nome, descricao: h.descricao, data: {} })));
    const niveis = [...new Set([minimo, ...lista.map(h => h.nivel)])].sort((a, b) => a - b);
    alvo.subclasses.push({
      id, kind: "subclass", parent: "srd51:class/" + s.classe, effects: [], nome: s.nome, descricao: s.descricao,
      data: { levels: niveis.map(level => ({ level, features: lista.filter(h => h.nivel === level).map(h => h.id) })), spells: [], expanded: [] },
    } as Registro);
  }
}
