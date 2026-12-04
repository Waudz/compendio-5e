// Apresentação do exemplar: o item mágico herda da base mundana antes e depois de identificar, sem revelar nada antes.
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { definirCatalogoDaCampanha } from "../catalogue/campanha";
import { srdItem } from "../catalogue/srd-2014-items";
import { sheet2014 } from "../criador/regras-2014";
import { pesoCarregado, podeEquipar } from "../ficha/estadoJogo";
import type { CharacterDraft } from "../rules/character-domain";
import { atributosDoExemplar, descricaoDoExemplar, empilha, imagemDoExemplar, pesoDoExemplar } from "./exemplar";
import { linhasDoItem } from "./PesquisaDeItens";

const draft = (inventory: CharacterDraft["inventory"]): CharacterDraft => ({ id: "p", name: "Teste", ruleset: "5e-2014", catalogueVersion: "character-srd-2014-v2",
  baseAbilities: { str: 15, dex: 12, con: 14, int: 10, wis: 12, cha: 8 }, raceId: "hill-dwarf", backgroundId: "acolyte", classId: "fighter", level: 1, decisions: [], inventory, currentHp: 10, temporaryHp: 0, spentResources: {} });
const afiada = { id: "a", itemId: "sword-of-sharpness", quantity: 1, baseItemId: "scimitar" };

describe("exemplar de item mágico com base", () => {
  beforeAll(() => { sheet2014(draft([])); });
  afterEach(() => definirCatalogoDaCampanha([], []));

  it("identificado: peso, dano, propriedades e imagem da cimitarra, com a descrição mágica", () => {
    const peso = srdItem("scimitar")!.peso!;
    expect(pesoDoExemplar(afiada)).toBe(peso);
    expect(pesoCarregado(draft([{ ...afiada, equipped: true, origin: "acquired" }]))).toBe(peso);
    const fatos = new Map(atributosDoExemplar(afiada));
    expect(fatos.get("Dano")).toContain("1d6");
    expect(fatos.get("Propriedades")).toBeTruthy();
    expect(fatos.get("Raridade")).toContain("requer sintonização");
    expect(descricaoDoExemplar(afiada).length).toBeGreaterThan(40);
    expect(imagemDoExemplar(afiada)).toBeTruthy();
    expect(empilha(afiada)).toBe(false);
    expect(podeEquipar("scimitar")).toBe(true);
  });
  it("não identificado: só o mundano, sem raridade, bônus ou descrição verdadeira, e sem empilhar", () => {
    definirCatalogoDaCampanha([{ item: { id: "unid-1", en: "Unidentified", nome: "Cimitarra", categoria: "arma", raridade: "mundano", peso: 1.5, arma: srdItem("scimitar")!.arma }, descricao: "Sem identificação.", mascara: true }], []);
    const oculto = { id: "b", itemId: "unid-1", quantity: 1, baseItemId: "scimitar" };
    const rotulos = atributosDoExemplar(oculto).map(([r]) => r);
    expect(rotulos).toContain("Dano");
    for (const r of ["Categoria", "Raridade", "Requisito", "Bônus mágico"]) expect(rotulos).not.toContain(r);
    expect(descricaoDoExemplar(oculto)).toBe("Sem identificação.");
    expect(empilha(oculto)).toBe(false);
  });
  it("pesquisa: arma com dano e peso; mágico com raridade, sintonização e base", () => {
    expect(linhasDoItem("scimitar").join(" ")).toMatch(/Arma marcial.*1d6.*kg/);
    expect(linhasDoItem("sword-of-sharpness").join(" ")).toMatch(/Arma mágica · .*Requer sintonização · Escolher base/);
  });
});
