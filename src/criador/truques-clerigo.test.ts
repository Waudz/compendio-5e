import { expect, it } from "vitest";
import type { CharacterDraft } from "../rules/character-domain";
import { choices2014, spells2014 } from "./regras-2014";

const clerigo = (level: number) => ({ id: "t", name: "T", ruleset: "5e-2014", catalogueVersion: "character-srd-2014-v2", baseAbilities: { str: 10, dex: 10, con: 10, int: 10, wis: 16, cha: 10 }, raceId: "human", backgroundId: "acolyte", classId: "cleric", level, decisions: [], inventory: [], currentHp: 1, temporaryHp: 0, spentResources: {} }) as unknown as CharacterDraft;

it("o clérigo escolhe Estabilizar entre os truques em qualquer nível, sem duplicata no catálogo", () => {
  for (const nivel of [1, 4, 10]) {
    const truques = choices2014(clerigo(nivel)).find(c => c.id === "cantrips")!;
    expect(truques.options.map(o => (typeof o === "string" ? o : o.id))).toContain("spare-the-dying");
  }
  expect(spells2014.filter(s => s.name === "Estabilizar" || s.id === "spare-the-dying")).toHaveLength(1);
});
