import { describe, expect, it } from "vitest";
import { ESCALA_DOS_LOCAIS, TIPOS_LOCAL, compararPorEscala, posicaoNaEscala } from "./campos";

describe("escala geográfica dos locais", () => {
  it("cobre todos os tipos existentes, sem repetir nem inventar tipos", () => {
    expect([...ESCALA_DOS_LOCAIS].sort()).toEqual([...TIPOS_LOCAL].sort());
    expect(new Set(ESCALA_DOS_LOCAIS).size).toBe(ESCALA_DOS_LOCAIS.length);
  });
  it("vai do plano aos estabelecimentos e residências", () => {
    const p = (t: string) => posicaoNaEscala(t);
    expect(p("Plano")).toBeLessThan(p("Mundo")); expect(p("Mundo")).toBeLessThan(p("Continente")); expect(p("Continente")).toBeLessThan(p("Região"));
    expect(p("Região")).toBeLessThan(p("Cidade")); expect(p("Cidade")).toBeLessThan(p("Bairro")); expect(p("Bairro")).toBeLessThan(p("Rua"));
    expect(p("Rua")).toBeLessThan(p("Taverna")); expect(p("Taverna")).toBeLessThan(p("Residência"));
  });
  it("A–Z dentro do mesmo tipo nas duas direções; sem tipo por último", () => {
    const locais = [{ nome: "Zênite", tipo: "Cidade" }, { nome: "Alfa", tipo: "Cidade" }, { nome: "Taberna do Gato", tipo: "Taverna" }, { nome: "Faerûn", tipo: "Continente" }, { nome: "Sem tipo" }];
    expect([...locais].sort((a, b) => compararPorEscala(a, b)).map(l => l.nome)).toEqual(["Faerûn", "Alfa", "Zênite", "Taberna do Gato", "Sem tipo"]);
    expect([...locais].sort((a, b) => compararPorEscala(a, b, true)).map(l => l.nome)).toEqual(["Taberna do Gato", "Alfa", "Zênite", "Faerûn", "Sem tipo"]);
  });
});
