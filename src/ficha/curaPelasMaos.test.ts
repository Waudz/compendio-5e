import { describe, expect, it } from "vitest";
import type { CharacterDraft } from "../rules/character-domain";
import { curarComMaosEmOutro } from "./inventarioAcoes";

const base: CharacterDraft = { id: "p", name: "P", ruleset: "5e-2014", catalogueVersion: "character-srd-2014-v2", baseAbilities: { str: 15, dex: 10, con: 12, int: 8, wis: 10, cha: 14 },
  raceId: "human", backgroundId: "soldier", classId: "paladin", level: 2, decisions: [], inventory: [], currentHp: 10, temporaryHp: 0, spentResources: {} };
const alvo = { ...base, id: "a", classId: "wizard", currentHp: 5, pvMaximo: 8 };

describe("Cura pelas Mãos em outro personagem", () => {
  it("gasta a reserva do paladino e cura o alvo até o máximo dele, sem tocar no resto", () => {
    const r = curarComMaosEmOutro(base, alvo, 6, "curar", "Alvo", "Paladino");
    if (!r.ok) throw Error(r.erro);
    expect(r.origem.spentResources["lay-on-hands"]).toBe(6);
    expect(r.destino.currentHp).toBe(8);
    expect(r.destino.inventory).toEqual(alvo.inventory);
    expect(r.destino.spentResources).toEqual(alvo.spentResources);
  });
  it("recusa passar da reserva e neutralizar com outro custo; neutralizar não muda os PV", () => {
    expect(curarComMaosEmOutro(base, alvo, 11, "curar", "A", "P").ok).toBe(false);
    expect(curarComMaosEmOutro(base, alvo, 4, "neutralizar", "A", "P").ok).toBe(false);
    const r = curarComMaosEmOutro(base, alvo, 5, "neutralizar", "A", "P");
    expect(r.ok && r.destino.currentHp).toBe(5);
  });
});
