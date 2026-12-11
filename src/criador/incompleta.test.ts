import { pendencias2014 } from "./pendencias";
import type { CharacterSheet } from "../rules/character-domain";
import { describe, expect, it } from "vitest";
import type { CharacterDraft } from "../rules/character-domain";
import { criacaoIncompleta } from "./incompleta";

const base = { catalogueVersion: "character-srd-2014-v2", abilityMethod: "point-buy", baseAbilities: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 },
  decisions: [{ id: "equipment-accepted", optionIds: ["yes"] }, { id: "background-equipment", optionIds: ["accepted"] }] } as unknown as CharacterDraft;
const pronta = { pending: [] as string[] };

describe("criação incompleta", () => {
  it("ficha completa não é marcada; escolha pendente, equipamento por aceitar ou atributos intocados são", () => {
    expect(criacaoIncompleta(pronta, base)).toBe(false);
    expect(criacaoIncompleta({ pending: ["background-feature"] }, base)).toBe(true);
    expect(criacaoIncompleta(pronta, { ...base, decisions: [] })).toBe(true);
    expect(criacaoIncompleta(pronta, { ...base, baseAbilities: { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 } })).toBe(true);
  });
  it("ficha de versão anterior não tem essas etapas", () => {
    expect(criacaoIncompleta({ pending: ["x"] }, { ...base, catalogueVersion: "pilot" } as unknown as CharacterDraft)).toBe(false);
  });
});

describe("pendência de atributos", () => {
  const draft = (v: number) => ({ id: "a", name: "A", ruleset: "5e-2014", catalogueVersion: "character-srd-2014-v2", baseAbilities: { str: v, dex: v, con: v, int: v, wis: v, cha: v },
    raceId: "dwarf", backgroundId: "acolyte", classId: "fighter", level: 1, decisions: [], inventory: [], currentHp: 7 }) as unknown as CharacterDraft;
  const chaves = (v: number) => pendencias2014(draft(v), { pending: [] } as unknown as CharacterSheet).map(p => p.chave);
  it("a revisão aponta o mesmo que o salvamento chama de incompleto", () => {
    expect(chaves(8)).toContain("atributos");
    expect(chaves(10)).not.toContain("atributos");
  });
});
