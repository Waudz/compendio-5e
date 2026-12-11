// Edição de itens na campanha: o que se muda na definição vale no inventário, na ficha, nos ataques e na Iniciativa (D&D 2014).
import { afterEach, describe, expect, it } from "vitest";
import { definirCatalogoDaCampanha } from "../catalogue/campanha";
import { itemSchema, type SrdItem } from "../catalogue/item-schema";
import { ehArmaDeMonge, itemFacts, itemParaRegras, srdItem, srdItemPadrao } from "../catalogue/srd-2014-items";
import type { CharacterDraft } from "../rules/character-domain";
import { statistics2014, VERSION_2014 } from "../criador/regras-2014";
import { chaveDeCargas, definirCargasGastas, descansoCurto, descansoLongo, podeEquipar } from "../ficha/estadoJogo";
import { dadosDaArma } from "../ficha/regrasFicha";
import { podeUsar, temCargas } from "../ficha/DialogosItem";

const inv = (itemId: string, extra: object = {}) => ({ id: "i-" + itemId, itemId, quantity: 1, equipped: true, origin: "acquired", ...extra });
const ficha = (classId: string, itens: ReturnType<typeof inv>[]): CharacterDraft => ({ id: "r", name: "Rhea", ruleset: "5e-2014", catalogueVersion: VERSION_2014,
  baseAbilities: { str: 10, dex: 16, con: 12, int: 10, wis: 14, cha: 10 }, raceId: "human", backgroundId: "acolyte", classId, level: 5, decisions: [], inventory: itens as never,
  currentHp: 20, temporaryHp: 0, spentResources: {} });
const editar = (id: string, patch: Partial<SrdItem>) => {
  const item = itemSchema.parse({ ...srdItemPadrao(id)!, ...patch });
  definirCatalogoDaCampanha([{ item }], []);
  return item;
};
afterEach(() => definirCatalogoDaCampanha([], []));
const ataque = (d: CharacterDraft, id: string) => statistics2014(d).attacks.find(a => a.id === id)!;

describe("arma de monge calculada (2014)", () => {
  it("espada curta e simples corpo a corpo sim; pesada, de duas mãos, à distância e outras marciais não", () => {
    const monge = (id: string) => ehArmaDeMonge(id, srdItemPadrao(id)!.arma!);
    expect(["shortsword", "club", "dagger", "quarterstaff", "spear"].map(monge)).toEqual([true, true, true, true, true]);
    expect(["greatclub", "shortbow", "longsword", "greataxe"].map(monge)).toEqual([false, false, false, false]);
  });
  it("o monge usa Destreza e o dado de Artes Marciais; com armadura não", () => {
    expect(ataque(ficha("monk", [inv("club")]), "club")).toMatchObject({ damage: "1d6", damageBonus: 3 });
    expect(ataque(ficha("fighter", [inv("club")]), "club")).toMatchObject({ damage: "1d4", damageBonus: 0 });
    expect(ataque(ficha("monk", [inv("club"), inv("leather-armor")]), "club")).toMatchObject({ damage: "1d4", damageBonus: 0 });
  });
  it("tirar a propriedade herdada muda o cálculo", () => {
    editar("greatclub", { arma: { ...srdItemPadrao("greatclub")!.arma!, propriedades: [] } });
    expect(ataque(ficha("monk", [inv("greatclub")]), "greatclub")).toMatchObject({ damageBonus: 3 });
  });
});

describe("edição na campanha vale nas regras", () => {
  it("arma: dano, bônus, propriedades e alcance; o catálogo original não muda", () => {
    editar("longsword", { arma: { categoria: "martial", alcance: "melee", propriedades: ["finesse", "reach"], dano: { dado: "2d6", tipo: "slashing" }, bonus: 2, alcanceCorpoM: 4.5 } });
    expect(ataque(ficha("fighter", [inv("longsword")]), "longsword")).toMatchObject({ damage: "2d6", damageBonus: 5, bonus: 3 + 3 + 2 });
    expect(dadosDaArma("longsword")).toMatchObject({ duasMaos: null, alcance: "4,5 m" });
    expect(srdItemPadrao("longsword")!.arma!.dano!.dado).toBe("1d8");
  });
  it("armadura e escudo: CA, limite de Destreza, Furtividade e bônus", () => {
    editar("leather-armor", { armadura: { categoria: "medium", ca: 14, somaDes: true, maxDes: 1, forMin: 0, furtividade: true, bonus: 1 } });
    const s = statistics2014(ficha("fighter", [inv("leather-armor")]));
    expect([s.ac, s.stealthDisadvantage]).toEqual([14 + 1 + 1, true]);
    editar("shield", { armadura: { ...srdItemPadrao("shield")!.armadura!, ca: 3 } });
    expect(statistics2014(ficha("fighter", [inv("shield")])).ac).toBe(13 + 3);
  });
  it("modificadores valem equipados e, quando exigem, só sintonizados", () => {
    editar("shield", { sintonia: true, modificadores: [{ alvo: "initiative", valor: 2 }, { alvo: "saves", valor: 1 }, { alvo: "speed", valor: 3 }] });
    const base = statistics2014(ficha("fighter", []));
    const solto = statistics2014(ficha("fighter", [inv("shield")])), preso = statistics2014(ficha("fighter", [inv("shield", { attuned: true })]));
    expect(solto.initiative).toBe(base.initiative);
    expect([preso.initiative - base.initiative, preso.saves.dex - base.saves.dex, preso.speed - base.speed]).toEqual([2, 1, 3]);
  });
  it("bônus próprio exige sintonização quando o item exige", () => {
    editar("longsword", { sintonia: true, arma: { ...srdItemPadrao("longsword")!.arma!, bonus: 1 } });
    expect(itemParaRegras(inv("longsword"))!.bonusMagico).toBeUndefined();
    expect(itemParaRegras(inv("longsword", { attuned: true }))!.bonusMagico).toBe(1);
  });
  it("consumível, equipável e detalhes mostram o que foi definido", () => {
    editar("potion-of-healing-common", { consumivel: false });
    expect(podeUsar("potion-of-healing-common")).toBe(false);
    editar("rope-hempen-50-feet", { consumivel: true, modificadores: [{ alvo: "ac", valor: 1 }], propriedadesEspeciais: "Brilha." });
    expect(podeEquipar("rope-hempen-50-feet")).toBe(true);
    expect(Object.fromEntries(itemFacts(srdItem("rope-hempen-50-feet")!))).toMatchObject({ "Consumível": "Sim", Modificadores: "CA +1", "Propriedades especiais": "Brilha." });
  });
  it("cargas ficam na ficha e voltam no descanso só quando o item recupera tudo nele", () => {
    editar("shield", { cargas: { maximo: 3, recarga: "curto" } });
    expect(temCargas("shield")).toBe(true);
    const d = definirCargasGastas(ficha("fighter", [inv("shield")]), "i-shield", 2);
    expect(descansoCurto(d).spentResources[chaveDeCargas("i-shield")]).toBeUndefined();
    editar("shield", { cargas: { maximo: 3, recarga: "amanhecer", recupera: "1d3" } });
    const longo = descansoLongo(d, 30);
    expect(longo.ok && longo.draft.spentResources[chaveDeCargas("i-shield")]).toBe(2);
  });
});
