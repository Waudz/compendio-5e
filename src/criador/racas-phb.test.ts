import { describe, expect, it } from "vitest";
import { catalog2014, choices2014, decide2014, magiasRaciais2014, proficiency2014, races2014, raceTraits2014, sheet2014, statistics2014, effectiveAbilities2014 } from "./regras-2014";
import { caracteristicasDaFicha } from "../ficha/regrasFicha";
import type { CharacterDraft } from "../rules/character-domain";

const base = (raceId: string, level = 1): CharacterDraft => ({ id: "t", name: "T", ruleset: "5e-2014", catalogueVersion: "character-srd-2014-v2",
  baseAbilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, raceId, backgroundId: "acolyte", classId: "fighter", level, decisions: [], inventory: [], currentHp: 1, temporaryHp: 0, spentResources: {} } as CharacterDraft);
const bonus = (raceId: string) => Object.fromEntries(Object.entries(effectiveAbilities2014(base(raceId))).filter(([, v]) => v !== 10).map(([k, v]) => [k, v - 10]));

describe("raças do Livro do Jogador de 2014", () => {
  it("cobre todas as raças e sub-raças", () => {
    expect(races2014.map(r => r.id).sort()).toEqual(["dragonborn", "drow", "fairy", "forest-gnome", "half-elf", "half-orc", "high-elf", "hill-dwarf", "human", "lightfoot-halfling", "mountain-dwarf", "rock-gnome", "stout-halfling", "tiefling", "variant-human", "wood-elf"]);
  });
  it("aplica os bônus de atributo", () => {
    expect(bonus("hill-dwarf")).toEqual({ con: 2, wis: 1 });
    expect(bonus("mountain-dwarf")).toEqual({ str: 2, con: 2 });
    expect(bonus("high-elf")).toEqual({ dex: 2, int: 1 });
    expect(bonus("wood-elf")).toEqual({ dex: 2, wis: 1 });
    expect(bonus("drow")).toEqual({ dex: 2, cha: 1 });
    expect(bonus("lightfoot-halfling")).toEqual({ dex: 2, cha: 1 });
    expect(bonus("stout-halfling")).toEqual({ dex: 2, con: 1 });
    expect(bonus("rock-gnome")).toEqual({ int: 2, con: 1 });
    expect(bonus("forest-gnome")).toEqual({ int: 2, dex: 1 });
    expect(bonus("human")).toEqual({ str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 });
    expect(bonus("dragonborn")).toEqual({ str: 2, cha: 1 });
    expect(bonus("half-orc")).toEqual({ str: 2, con: 1 });
    expect(bonus("tiefling")).toEqual({ cha: 2, int: 1 });
    expect(bonus("half-elf")).toEqual({ cha: 2 });
    expect(bonus("variant-human")).toEqual({});
  });
  it("elfo da floresta: 10,5 m, armas élficas, Máscara da Natureza e o que herda do elfo", () => {
    const d = base("wood-elf");
    expect(statistics2014(d).speed).toBeCloseTo(10.5);
    expect(proficiency2014(d)).toEqual(expect.arrayContaining(["weapon: longswords", "weapon: shortswords", "weapon: shortbows", "weapon: longbows"]));
    expect(raceTraits2014(d).map(t => t.index)).toEqual(expect.arrayContaining(["darkvision", "fey-ancestry", "trance", "keen-senses", "elf-weapon-training", "fleet-of-foot", "mask-of-the-wild"]));
    const s = sheet2014(d);
    expect(s.skills).toContain("perception");
    expect(s.languages).toEqual(expect.arrayContaining(["common", "elvish"]));
  });
  it("drow: visão superior no lugar da comum, magias por nível e usos", () => {
    const d = base("drow", 5);
    const tracos = raceTraits2014(d).map(t => t.index);
    expect(tracos).toContain("superior-darkvision"); expect(tracos).not.toContain("darkvision");
    expect(magiasRaciais2014(base("drow"))).toEqual(["dancing-lights"]);
    expect(magiasRaciais2014(d)).toEqual(["dancing-lights", "faerie-fire", "darkness"]);
    expect(Object.keys(sheet2014(d).resources)).toEqual(expect.arrayContaining(["drow-faerie-fire", "drow-darkness"]));
    expect(proficiency2014(d)).toEqual(expect.arrayContaining(["weapon: rapiers", "weapon: hand-crossbows"]));
    expect(proficiency2014(d)).not.toContain("weapon: longbows");
  });
  it("anão da montanha e halfling robusto", () => {
    expect(proficiency2014(base("mountain-dwarf"))).toEqual(expect.arrayContaining(["armor: light-armor", "armor: medium-armor", "weapon: warhammers"]));
    expect(statistics2014(base("mountain-dwarf")).speed).toBeCloseTo(7.5);
    expect(raceTraits2014(base("stout-halfling")).map(t => t.index)).toEqual(expect.arrayContaining(["lucky", "brave", "stout-resilience"]));
  });
  it("humano variante: dois atributos, uma perícia, um talento com efeito e idioma", () => {
    let d = base("variant-human", 3);
    expect(choices2014(d).filter(c => /^racial-/.test(c.id)).map(c => `${c.id}:${c.count}`).sort()).toEqual(["racial-abilities:2", "racial-feat:1", "racial-languages:1", "racial-skills:1"]);
    const antes = statistics2014(d);
    d = decide2014(decide2014(d, "racial-abilities", ["dex", "wis"]), "racial-feat", ["feat-alert"]);
    expect(effectiveAbilities2014(d)).toMatchObject({ dex: 11, wis: 11, str: 10 });
    expect(statistics2014(d).initiative).toBe(antes.initiative + 5);
    expect(caracteristicasDaFicha(d, sheet2014(d)).find(c => c.nome === "Alerta")?.origem).toBe("Talento");
    const duro = decide2014(base("variant-human", 3), "racial-feat", ["feat-tough"]);
    expect(sheet2014(duro).maxHp - sheet2014(base("variant-human", 3)).maxHp).toBe(6);
  });
  it("meio-orc e tiefling seguem com os recursos raciais", () => {
    expect(Object.keys(sheet2014(base("half-orc")).resources)).toContain("relentless-endurance");
    expect(Object.keys(sheet2014(base("tiefling", 5)).resources)).toEqual(expect.arrayContaining(["infernal-rebuke", "infernal-darkness"]));
    expect(catalog2014(base("half-orc")).races["half-orc"]).toBeTruthy();
  });
});

describe("Fada", () => {
  const com = (extra: [string, string[]][], level = 1) => ({ ...base("fairy", level), decisions: extra.map(([id, optionIds]) => ({ id, optionIds })) }) as CharacterDraft;
  it("distribui +2/+1 ou +1 em três", () => {
    const a = effectiveAbilities2014(com([["racial-ability-mode", ["two-and-one"]], ["racial-ability-major", ["dex"]], ["racial-abilities", ["wis"]]]));
    expect([a.dex, a.wis, a.str]).toEqual([12, 11, 10]);
    const b = effectiveAbilities2014(com([["racial-ability-mode", ["one-each"]], ["racial-abilities", ["dex", "wis", "cha"]]]));
    expect([b.dex, b.wis, b.cha]).toEqual([11, 11, 11]);
    expect(sheet2014(com([["racial-ability-mode", ["two-and-one"]], ["racial-ability-major", ["dex"]], ["racial-abilities", ["wis"]]])).abilities.dex).toBe(12);
  });
  it("concede magias e usos por nível, voo e tamanho pequeno", () => {
    expect(magiasRaciais2014(base("fairy"))).toEqual(["druidcraft"]);
    expect(magiasRaciais2014(base("fairy", 5))).toEqual(["druidcraft", "faerie-fire", "enlarge-reduce"]);
    expect(Object.keys(sheet2014(base("fairy", 5)).resources)).toEqual(expect.arrayContaining(["fairy-faerie-fire", "fairy-enlarge"]));
    expect(statistics2014(base("fairy")).flight).toBeCloseTo(9);
    expect(raceTraits2014(base("fairy")).map(t => t.name)).toEqual(["Criatura feérica", "Voo", "Magia das fadas"]);
  });
});

it("as escolhas de montagem da Fada não viram habilidades na ficha", () => {
  const d = { ...base("fairy", 3), decisions: [{ id: "racial-ability-mode", optionIds: ["two-and-one"] }, { id: "racial-spell-ability", optionIds: ["wis"] }] } as CharacterDraft;
  expect(caracteristicasDaFicha(d, sheet2014(d)).filter(c => /^\+2|^Wis$/.test(c.nome))).toEqual([]);
});
