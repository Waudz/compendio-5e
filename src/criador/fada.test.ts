// Fada (The Wild Beyond the Witchlight, regras de 2014): ficha existente passa a Fada sem perder nada, e evolui sem duplicar.
import { describe, expect, it } from "vitest";
import { change2014, decide2014, effectiveAbilities2014, magiasRaciais2014, sheet2014, statistics2014, choices2014 } from "./regras-2014";
import { etapaDaEscolha, pendencias2014 } from "./pendencias";
import { caracteristicasDaFicha, magiasDaFicha } from "../ficha/regrasFicha";
import { conjurar, formasDeConjurar } from "../ficha/conjurar";
import { descansoCurto, descansoLongo } from "../ficha/estadoJogo";
import type { CharacterDraft } from "../rules/character-domain";

const antiga: CharacterDraft = { id: "ely", name: "Elythelys", ruleset: "5e-2014", catalogueVersion: "character-srd-2014-v2",
  baseAbilities: { str: 8, dex: 15, con: 13, int: 10, wis: 14, cha: 12 }, raceId: "high-elf", backgroundId: "acolyte", classId: "ranger", level: 1,
  decisions: [{ id: "racial-cantrip", optionIds: ["light"] }, { id: "skills", optionIds: ["stealth"] }],
  inventory: [{ id: "a", itemId: "leather-armor", quantity: 1, equipped: true, origin: "acquired" }], currentHp: 7, temporaryHp: 0, spentResources: {} } as CharacterDraft;

/** O mesmo que o passo "Raça" do criador faz ao trocar. */
const virarFada = (d: CharacterDraft) => change2014(d, { raceId: "fairy", decisions: d.decisions.filter(c => etapaDaEscolha(c.id) !== "raca") });
const escolhas = (d: CharacterDraft) => [["racial-ability-mode", ["two-and-one"]], ["racial-ability-major", ["dex"]], ["racial-abilities", ["wis"]], ["racial-spell-ability", ["wis"]], ["racial-languages", ["elvish"]]]
  .reduce((x, [id, v]) => decide2014(x, id as string, v as string[]), d);
const nivel = (d: CharacterDraft, level: number) => change2014(d, { level });
const racial = (d: CharacterDraft, id: string) => magiasDaFicha(d, sheet2014(d)).find(m => m.magia.id === id)!;

describe("Fada", () => {
  it("ficha existente passa a Fada preservando o que já tinha", () => {
    const nova = escolhas(virarFada(antiga));
    for (const k of ["id", "name", "level", "classId", "backgroundId", "baseAbilities", "inventory", "currentHp"] as const) expect(nova[k]).toEqual(antiga[k]);
    expect(nova.decisions.find(c => c.id === "skills")?.optionIds).toEqual(["stealth"]);
    expect(nova.decisions.some(c => c.id === "racial-cantrip")).toBe(false);
    expect(effectiveAbilities2014(nova)).toMatchObject({ dex: 17, wis: 15, int: 10 });
    expect(sheet2014(nova).languages).toEqual(expect.arrayContaining(["common", "elvish"]));
    expect(pendencias2014(nova, sheet2014(nova)).filter(p => p.etapa === "raca")).toEqual([]);
    expect(choices2014(nova).filter(c => c.id === "racial-spell-ability")[0].options.map(o => o.id)).toEqual(["int", "wis", "cha"]);
  });
  it("evolui para 3 e 5 sem duplicar magias, usos nem características", () => {
    const um = escolhas(virarFada(antiga));
    expect(magiasRaciais2014(um)).toEqual(["druidcraft"]);
    expect(Object.keys(sheet2014(um).resources).filter(r => r.startsWith("fairy"))).toEqual([]);
    const tres = nivel(um, 3), cinco = nivel(tres, 5);
    expect(magiasRaciais2014(tres)).toEqual(["druidcraft", "faerie-fire"]);
    expect(magiasRaciais2014(cinco)).toEqual(["druidcraft", "faerie-fire", "enlarge-reduce"]);
    const ids = magiasDaFicha(cinco, sheet2014(cinco)).map(m => m.magia.id);
    expect(ids).toEqual([...new Set(ids)]);
    const nomes = caracteristicasDaFicha(cinco, sheet2014(cinco)).map(c => c.nome);
    expect(nomes).toEqual([...new Set(nomes)]);
    expect(["druidcraft", "faerie-fire", "enlarge-reduce"].map(id => racial(cinco, id).magia.name)).toEqual(["Arte Druídica", "Fogo das Fadas", "Aumentar/Reduzir"]);
    expect(racial(cinco, "druidcraft").fonte?.atributo).toBe("wis");
  });
  it("usa a magia racial uma vez por descanso longo ou gasta espaço de magia", () => {
    const cinco = nivel(escolhas(virarFada(antiga)), 5), item = racial(cinco, "faerie-fire");
    const formas = formasDeConjurar(cinco, sheet2014(cinco), item).map(f => f.id);
    expect(formas[0]).toBe("fairy-faerie-fire");
    expect(formas.some(f => f.startsWith("spell-slot-"))).toBe(true);   // patrulheiro de 5º nível tem espaços
    const usou = conjurar(cinco, sheet2014(cinco), item, "fairy-faerie-fire");
    expect(usou.ok && usou.draft.spentResources["fairy-faerie-fire"]).toBe(1);
    const depois = usou.ok ? usou.draft : cinco;
    expect(descansoCurto(depois).spentResources["fairy-faerie-fire"]).toBe(1);
    const longo = descansoLongo(depois, 30);
    expect(longo.ok && longo.draft.spentResources["fairy-faerie-fire"]).toBeFalsy();
  });
  it("voa 9 m com armadura leve ou escudo, não com média ou pesada", () => {
    const fada = escolhas(virarFada(antiga));
    const com = (...itemIds: string[]) => statistics2014({ ...fada, inventory: itemIds.map((itemId, i) => ({ id: String(i), itemId, quantity: 1, equipped: true, origin: "acquired" as const })) });
    expect(com().speed).toBeCloseTo(9);
    expect(com("leather-armor", "shield").flight).toBeCloseTo(9);
    expect(com("scale-mail").flight).toBe(0);
    expect(com("chain-mail").flight).toBe(0);
  });
});
