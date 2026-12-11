/** De onde vem cada habilidade: lido dos próprios níveis de classes e subclasses; as opções escolhidas (invocações, metamágica etc.) pelo identificador. */
import dados from "../../../criador/data/character-2014.json";
import "../../../criador/dominios-extra";
import "../../../criador/subclasses-extra";
import { label2014 } from "../../../criador/regras-2014";

export type Origem = { fontes: { rotulo: string; niveis: number[] }[]; texto: string; classes: string[]; niveis: number[] };
type Nivel = { level: number; features: string[] };
const classe = (id: string) => `srd51:class/${id}`;
/** Opções que não aparecem nos níveis: [prefixo do identificador, classe, complemento]. */
const OPCOES: [string, string, string][] = [
  ["metamagic-", "sorcerer", "Metamágica"], ["eldritch-invocation-", "warlock", "Invocação mística"], ["pact-of-", "warlock", "Dádiva do pacto"],
  ["fighter-fighting-style-", "fighter", "Estilo de combate"], ["ranger-fighting-style-", "ranger", "Estilo de combate"], ["fighting-style-", "paladin", "Estilo de combate"],
  ["circle-of-the-land-", "druid", "Círculo da Terra"], ["circle-spells-", "druid", "Círculo da Terra"], ["dragon-ancestor-", "sorcerer", "Linhagem Dracônica"],
  ["hunters-prey-", "ranger", "Caçador"], ["defensive-tactics-", "ranger", "Caçador"], ["multiattack-", "ranger", "Caçador"], ["superior-hunters-defense-", "ranger", "Caçador"],
  ["maneuver-", "fighter", "Manobra"], ["transmuters-stone-", "wizard", "Pedra do Transmutador"], ["student-of-war-", "fighter", "Estudante da Guerra"], ["discipline-", "monk", "Disciplina elemental"],
  ["totem-spirit-", "barbarian", "Espírito totêmico"], ["totem-aspect-", "barbarian", "Aspecto da fera"], ["totem-attunement-", "barbarian", "Sintonia totêmica"],
];

function montar() {
  const mapa = new Map<string, { rotulo: string; classe: string; nivel: number }[]>();
  const juntar = (feature: string, rotulo: string, c: string, nivel: number) => (mapa.get(feature) ?? mapa.set(feature, []).get(feature)!).push({ rotulo, classe: c, nivel });
  for (const c of dados.classes as unknown as { id: string; data: { levels: Nivel[] } }[]) for (const n of c.data.levels) for (const f of n.features) juntar(f, label2014(c.id), label2014(c.id), n.level);
  for (const s of dados.subclasses as unknown as { id: string; parent: string; data: { levels: Nivel[] } }[]) for (const n of s.data.levels) for (const f of n.features) juntar(f, `${label2014(s.parent)} · ${label2014(s.id)}`, label2014(s.parent), n.level);
  return mapa;
}
let cache: ReturnType<typeof montar> | undefined;

export function origemDaHabilidade(id: string): Origem | undefined {
  const fontes = (cache ??= montar()).get(id);
  if (fontes) {
    const porRotulo = new Map<string, number[]>();
    for (const f of fontes) porRotulo.set(f.rotulo, [...(porRotulo.get(f.rotulo) ?? []), f.nivel]);
    return {
      fontes: [...porRotulo].map(([rotulo, niveis]) => ({ rotulo, niveis: [...new Set(niveis)] })),
      texto: [...porRotulo].map(([r, n]) => `${r} · Nível ${[...new Set(n)].join(", ")}`).join(" / "),
      classes: [...new Set(fontes.map(f => f.classe))], niveis: [...new Set(fontes.map(f => f.nivel))],
    };
  }
  const curto = id.replace("srd51:feature/", ""), opcao = OPCOES.find(([p]) => curto.startsWith(p));
  if (!opcao) return undefined;
  const nome = label2014(classe(opcao[1]));
  return { fontes: [{ rotulo: `${nome} · ${opcao[2]}`, niveis: [] }], texto: `${nome} · ${opcao[2]}`, classes: [nome], niveis: [] };
}
