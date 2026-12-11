import { expect, it } from "vitest";
import type { CharacterDraft } from "../rules/character-domain";
import { choices2014, magiasSemprePreparadas2014 } from "./regras-2014";

it("o terreno do Círculo da Terra concede as magias por nível, sempre preparadas e fora das escolhas", () => {
  const d = (level: number, terreno = "forest") => ({ id: "t", name: "T", ruleset: "5e-2014", catalogueVersion: "character-srd-2014-v2", baseAbilities: { str: 10, dex: 10, con: 12, int: 10, wis: 16, cha: 10 }, raceId: "human", backgroundId: "acolyte", classId: "druid", level, decisions: [{ id: "subclass", optionIds: ["land"] }, { id: "srd51:feature/circle-of-the-land:option", optionIds: ["srd51:feature/circle-of-the-land-" + terreno] }], inventory: [], currentHp: 1, temporaryHp: 0, spentResources: {} }) as unknown as CharacterDraft;
  const ids = (x: CharacterDraft) => magiasSemprePreparadas2014(x).map(m => m.id).sort();
  expect(ids(d(3))).toEqual(["barkskin", "spider-climb"]);
  expect(ids(d(5))).toEqual(["barkskin", "call-lightning", "plant-growth", "spider-climb"]);
  expect(ids(d(5, "arctic"))).toEqual(["hold-person", "sleet-storm", "slow", "spike-growth"]);
  const preparadas = choices2014(d(5)).find(c => c.id === "spells-prepared")!;
  expect(preparadas.options.map(o => o.id)).not.toContain("barkskin");
});
