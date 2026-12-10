import { describe, expect, it } from "vitest";
import { choices2014, decide2014, proficiency2014, sheet2014 } from "../criador/regras-2014";
import { caracteristicasDaFicha } from "./regrasFicha";
import type { CharacterDraft } from "../rules/character-domain";

function ficha(classId: string, level = 3): CharacterDraft {
  let d = { id: "t", name: "T", ruleset: "5e-2014", catalogueVersion: "character-srd-2014-v2", baseAbilities: { str: 14, dex: 14, con: 14, int: 14, wis: 14, cha: 14 },
    raceId: "dragonborn", backgroundId: "outlander", classId, level, decisions: [], inventory: [], currentHp: 1, temporaryHp: 0, spentResources: {} } as CharacterDraft;
  for (let i = 0; i < 3; i++) for (const c of choices2014(d)) if (!d.decisions.some(x => x.id === c.id)) d = decide2014(d, c.id, c.options.slice(0, c.count).map(o => o.id));
  return d;
}
const nomes = (d: CharacterDraft) => caracteristicasDaFicha(d, sheet2014(d)).map(c => c.nome);

describe("habilidades com escolhas e proficiências", () => {
  it("o estilo de luta vem junto do recurso, uma vez só", () => {
    const n = nomes(ficha("fighter"));
    expect(n).toContain("Estilo de Luta: Arquearia");
    expect(n).not.toContain("Estilo de Luta"); expect(n).not.toContain("Arquearia");
    const c = caracteristicasDaFicha(ficha("fighter"), sheet2014(ficha("fighter"))).find(x => x.nome === "Estilo de Luta: Arquearia")!;
    expect(c.descricao).toMatch(/\+2/); expect(c.antes).toBe("srd51:feature/fighter-fighting-style");
  });
  it("ferramenta não é habilidade: fica nas proficiências", () => {
    const d = ficha("bard");
    expect(proficiency2014(d).some(p => p.startsWith("tool:"))).toBe(true);
    expect(nomes(d).join("|")).not.toMatch(/Tambor|Saltério|Gaita/);
  });
  it("cor do dragão, inimigo e terreno completam o nome; invocações ficam separadas", () => {
    const patrulheiro = nomes(ficha("ranger"));
    expect(patrulheiro).toContain("Ancestralidade Dracônica: Negro");
    expect(patrulheiro.some(n => n.startsWith("Inimigo Favorito: "))).toBe(true);
    expect(patrulheiro.some(n => n.startsWith("Explorador Natural: "))).toBe(true);
    expect(patrulheiro).not.toContain("Negro");
    expect(nomes(ficha("warlock")).filter(n => n.startsWith("Invocação Mística: "))).toHaveLength(2);
  });
});
