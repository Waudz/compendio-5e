import { describe, expect, it } from "vitest";
import { ajustarPrecos, type OfertaComOrigem } from "./PrecosEmLote";

const oferta = (id: string, valor: number | null): OfertaComOrigem => ({ origem: "bau", oferta: id, exemplar: { id, itemId: "dagger", quantity: 1, equipped: false, origin: "acquired" }, valor, moeda: valor === null ? null : "gp" });

describe("preços em lote", () => {
  const duas = [oferta("a", 10), oferta("b", null)];
  it("valor e a negociar valem para todas; percentual só para quem tem preço", () => {
    expect(ajustarPrecos(duas, { tipo: "valor", valor: 3, moeda: "sp" }).map(l => [l.valor, l.moeda])).toEqual([[3, "sp"], [3, "sp"]]);
    expect(ajustarPrecos(duas, { tipo: "percentual", percentual: -15 })).toEqual([{ origem: "bau", exemplar: "a", disponivel: true, valor: 9, moeda: "gp" }]);
    expect(ajustarPrecos(duas, { tipo: "negociar" }).every(l => l.valor === null && l.moeda === null)).toBe(true);
  });
  it("catálogo usa a referência do item; retirar mantém o preço", () => {
    expect(ajustarPrecos(duas, { tipo: "catalogo" }).map(l => l.valor)).toEqual([2, 2]);
    expect(ajustarPrecos(duas, { tipo: "retirar" })[0]).toMatchObject({ disponivel: false, valor: 10 });
  });
});
