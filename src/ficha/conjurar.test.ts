import { describe, expect, it } from "vitest";
import { spells2014 } from "../criador/regras-2014";
import type { CharacterDraft, CharacterSheet } from "../rules/character-domain";
import { conjurar, danoNoNivel, formasDeConjurar } from "./conjurar";
import { lerEstadoJogo } from "./estadoJogo";
import type { MagiaDaFicha } from "./regrasFicha";

const item = (id: string): MagiaDaFicha => ({ chave: id, magia: spells2014.find(m => m.id === id)!, origem: "preparada", fonte: null });
const draft = { classId: "wizard", level: 5, spentResources: {}, decisions: [] } as unknown as CharacterDraft;
const ficha = (gasto: number) => ({ resources: { "spell-slot-1": { maximum: 4, remaining: 4 - gasto, spent: gasto }, "spell-slot-2": { maximum: 3, remaining: 3, spent: 0 } } }) as unknown as CharacterSheet;

describe("conjuração", () => {
  it("oferece os espaços do círculo ou acima e gasta o escolhido", () => {
    expect(formasDeConjurar(draft, ficha(0), item("magic-missile")).map(f => f.id)).toEqual(["spell-slot-1", "spell-slot-2"]);
    const r = conjurar(draft, ficha(0), item("magic-missile"), "spell-slot-2");
    expect(r.ok && r.draft.spentResources).toEqual({ "spell-slot-2": 1 });
  });
  it("sem espaço, recusa; ritual não gasta e concentração é única", () => {
    expect(conjurar(draft, ficha(4), item("magic-missile"), "spell-slot-1").ok).toBe(false);
    const r = conjurar(draft, ficha(0), item("detect-magic"), "ritual");
    expect(r.ok && r.draft.spentResources).toEqual({});
    expect(r.ok && lerEstadoJogo(r.draft).concentracao).toBe(item("detect-magic").magia.name);
  });
  it("truque cresce com o nível", () => {
    expect([1, 5, 11, 17].map(n => danoNoNivel(item("fire-bolt"), "1d10 de dano", n))).toEqual(["1d10 de dano", "2d10 de dano", "3d10 de dano", "4d10 de dano"]);
  });
});
