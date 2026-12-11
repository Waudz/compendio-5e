import { magiasDaFicha } from "../ficha/regrasFicha";
import { expect, it } from "vitest";
import type { CharacterDraft } from "../rules/character-domain";
import { automaticSpells2014, choices2014, equipmentRequirement2014, features2014, label2014, proficiency2014, sheet2014, statistics2014 } from "./regras-2014";

const clerigo = (dominio: string, level: number) => ({ id: "t", name: "T", ruleset: "5e-2014", catalogueVersion: "character-srd-2014-v2", baseAbilities: { str: 10, dex: 10, con: 10, int: 10, wis: 16, cha: 10 }, raceId: "human", backgroundId: "acolyte", classId: "cleric", level, decisions: [{ id: "subclass", optionIds: [dominio] }], inventory: [], currentHp: 1, temporaryHp: 0, spentResources: {} }) as unknown as CharacterDraft;
const ids = (d: CharacterDraft) => features2014(d).map(f => f.id.split("/").pop());

it("o clérigo escolhe Vida ou Tempestade já no nível 1", () => {
  const escolha = choices2014(clerigo("tempest", 1)).find(c => c.id === "subclass")!;
  expect(escolha.options.map(o => (typeof o === "string" ? o : o.id))).toEqual(expect.arrayContaining(["life", "tempest"]));
  expect(label2014("tempest")).toBe("Tempestade");
});
it("Tempestade dá proficiências, habilidades por nível, usos por Sabedoria e magias sempre preparadas", () => {
  const um = clerigo("tempest", 1);
  expect(proficiency2014(um)).toEqual(expect.arrayContaining(["weapon: martial-weapons", "armor: heavy-armor"]));
  expect(ids(um)).toContain("wrath-of-the-storm");
  expect(ids(um)).not.toContain("channel-divinity-destructive-wrath");
  expect(sheet2014(um).resources["wrath-of-the-storm"]).toBeTruthy();
  expect(automaticSpells2014(um).map(s => s.id)).toEqual(expect.arrayContaining(["fog-cloud", "thunderwave"]));
  const dezessete = clerigo("tempest", 17);
  expect(ids(dezessete)).toEqual(expect.arrayContaining(["channel-divinity-destructive-wrath", "thunderbolt-strike", "divine-strike-tempest", "stormborn"]));
  expect(automaticSpells2014(dezessete).map(s => s.name)).toEqual(expect.arrayContaining(["Nevasca", "Tempestade de Gelo", "Onda Destrutiva", "Praga de Insetos"]));
  const preparar = choices2014(dezessete).find(c => c.id === "spells-prepared")!;
  expect(preparar.options.map(o => (typeof o === "string" ? o : o.id))).not.toContain("call-lightning");
});
it("trocar o domínio troca só o que vem dele", () => {
  expect(ids(clerigo("life", 8))).toContain("divine-strike");
  expect(ids(clerigo("life", 8))).not.toContain("wrath-of-the-storm");
  expect(automaticSpells2014(clerigo("tempest", 1)).map(s => s.id)).not.toContain("bless");
});
it("a cota de malha fica liberada no nível 1 e entra na CA, com a penalidade de Força quando falta", () => {
  expect(equipmentRequirement2014(clerigo("tempest", 1), "chain-mail")).toBe(true);
  expect(equipmentRequirement2014(clerigo("", 1), "chain-mail")).toBe(false);
  const fichaDe = (dominio: string) => statistics2014({ ...clerigo(dominio, 1), inventory: [{ id: "a", itemId: "chain-mail", quantity: 1, equipped: true }] } as unknown as CharacterDraft);
  expect(fichaDe("tempest")).toMatchObject({ ac: 16, armorWithoutProficiency: false });
  expect(fichaDe("tempest").speed).toBeCloseTo(6);   // Força 11, abaixo de 13
  expect(fichaDe("life").armorWithoutProficiency).toBe(false);
});
it("na ficha cada magia de domínio aparece uma vez, como sempre preparada e com Sabedoria, por nível", () => {
  const pares = [[1, ["fog-cloud", "thunderwave"]], [3, ["gust-of-wind", "shatter"]], [5, ["call-lightning", "sleet-storm"]], [7, ["control-water", "ice-storm"]], [9, ["destructive-wave", "insect-plague"]]] as const;
  const ate: string[] = [];
  for (const [nivel, novas] of pares) {
    ate.push(...novas);
    const d = clerigo("tempest", nivel);
    const dominio = magiasDaFicha(d, sheet2014(d)).filter(m => m.origem.includes("sempre preparada"));
    expect(dominio.map(m => m.magia.id).sort()).toEqual([...ate].sort());
    expect(dominio.every(m => m.fonte?.atributo === "wis")).toBe(true);
  }
});
