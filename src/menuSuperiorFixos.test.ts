import { describe, expect, it } from "vitest";
import { dividirMenu, FAVORITOS } from "./MenuSuperior";

describe("menu superior: itens fixos", () => {
  it("sem escolha vale o padrão do papel; com escolha, só aparece o que foi fixado, na ordem escolhida", () => {
    const padrao = dividirMenu("mestre").favoritos.map(i => i.titulo);
    expect(padrao.length).toBe(FAVORITOS.mestre.length);
    const escolhido = dividirMenu("mestre", ["secao:diario", "secao:iniciativa"]).favoritos.map(i => i.titulo);
    expect(escolhido).toEqual(["Diário", "Iniciativa"]);
  });
  it("Módulos lista todos os itens (os fixados também), para poder soltar o alfinete", () => {
    const { favoritos, modulos } = dividirMenu("mestre");
    const todos = modulos.flatMap(g => g.itens.map(i => i.titulo));
    for (const f of favoritos) expect(todos).toContain(f.titulo);
  });
});
