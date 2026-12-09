import { describe, expect, it } from "vitest";
import { depositoDoPreparado, lootDoDeposito } from "./recipientePreparado";
import type { ItemLoot } from "./loot";

// encontro já existente: itens sem aparência, um avulso, um documento e moedas, exatamente como estão gravados
const antigos: ItemLoot[] = [
  { id: "m1", moeda: "gp", nome: "peças de ouro", quantidade: 32 }, { id: "m2", moeda: "sp", nome: "peças de prata", quantidade: 47 },
  { id: "a", itemId: "dagger", nome: "Adaga", quantidade: 1, cd: 12 }, { id: "b", nome: "Pedra da boa sorte", quantidade: 1 },
  { id: "c", nome: "Diário de Aventureiro", quantidade: 1, descobertaId: "d1" }, { id: "f", itemId: "arrow", nome: "Flecha", quantidade: 12 },
];

describe("recipiente preparado no inventário compartilhado", () => {
  it("apresenta moedas e itens (inclusive avulsos e documentos) sem exigir recriar o recipiente", () => {
    const d = depositoDoPreparado({ id: "r", nome: "Cadáver", itens: antigos });
    expect(d.coins).toEqual({ gp: 32, sp: 47 });
    expect(d.items.map(i => [i.id, i.quantity])).toEqual([["a", 1], ["b", 1], ["c", 1], ["f", 12]]);
    expect(d.items.find(i => i.id === "b")!.customName).toBe("Pedra da boa sorte");
  });
  it("devolve as alterações ao encontro preservando CD, documento e descrição", () => {
    const d = depositoDoPreparado({ id: "r", nome: "Cadáver", itens: antigos });
    const novo = lootDoDeposito(antigos, d.items.filter(i => i.id !== "b").map(i => (i.id === "f" ? { ...i, quantity: 5, imageId: "img" } : i)), { ...d.coins, gp: 40, cp: 3 });
    expect(novo.find(i => i.id === "a")).toMatchObject({ cd: 12, itemId: "dagger" });
    expect(novo.find(i => i.id === "c")).toMatchObject({ descobertaId: "d1", quantidade: 1 });
    expect(novo.find(i => i.id === "f")).toMatchObject({ quantidade: 5, imageId: "img" });
    expect(novo.some(i => i.id === "b")).toBe(false);
    expect(novo.filter(i => i.moeda).map(i => [i.moeda, i.quantidade, i.id === "m1" || undefined])).toEqual([["cp", 3, undefined], ["sp", 47, undefined], ["gp", 40, true]]);
  });
});

import { itemLootValido } from "./loot";
describe("aparência do exemplar no encontro", () => {
  it("a aparência escolhida sobrevive à validação ao reabrir o encontro", () => {
    expect(itemLootValido({ id: "x", itemId: "dagger", nome: "Adaga", quantidade: 1, imageId: "img-2" })?.imageId).toBe("img-2");
  });
});
