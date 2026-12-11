import { describe, expect, it } from "vitest";
import { precoDoCatalogo, textoDoPreco } from "./Comercio";

describe("preço de comércio", () => {
  it("sem preço aparece como A negociar; o preço mostra a sigla da moeda", () => {
    expect(textoDoPreco(undefined)).toBe("A negociar");
    expect(textoDoPreco({ v: 5, u: "gp" })).toBe("5 PO");
  });
  it("sugere o custo do catálogo só quando é um valor inteiro", () => {
    expect(precoDoCatalogo("longsword")).toEqual({ v: 15, u: "gp" });
    expect(precoDoCatalogo("item-inexistente")).toBeNull();
  });
});
