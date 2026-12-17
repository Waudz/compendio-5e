import { describe, expect, it } from "vitest";
import { ehMontaria } from "./CabecalhoDoInventario";

describe("montarias e veículos", () => {
  it("cavalo, carroça e carruagem não vão para personagens", () => {
    for (const itemId of ["horse-riding", "cart", "carriage", "chariot"]) expect(ehMontaria({ itemId })).toBe(true);
    expect(ehMontaria({ itemId: "saddle-riding" })).toBe(false);
    expect(ehMontaria({ itemId: "rope-hempen-50-feet" })).toBe(false);
  });
});
