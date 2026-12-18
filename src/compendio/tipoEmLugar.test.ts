import { describe, expect, it } from "vitest";
import { tipoEmLugar } from "./campos";

describe("tipoEmLugar", () => {
  it("junta o tipo ao local superior", () => {
    expect(tipoEmLugar("Estabelecimento", "Julkuon")).toBe("Estabelecimento em Julkuon");
    expect(tipoEmLugar("Cidade", " Costa da Espada ")).toBe("Cidade em Costa da Espada");
  });
  it("sem superior mostra só o tipo", () => {
    expect(tipoEmLugar("Vila", undefined)).toBe("Vila");
    expect(tipoEmLugar(undefined, undefined)).toBe("");
  });
});
