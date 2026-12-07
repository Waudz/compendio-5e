import { describe, expect, it } from "vitest";
import { filtrarItens } from "./CabecalhoDoInventario";

const itens = [{ itemId: "longsword" }, { itemId: "shield" }, { itemId: "potion-of-healing" }, { itemId: "carta" }];
const nome = (i: { itemId: string }) => i.itemId;
describe("filtro compartilhado dos inventários", () => {
  it("busca pelo nome e filtra por categoria igual em qualquer inventário", () => {
    expect(filtrarItens(itens, { texto: "SHI", filtro: "todos", nome, documento: () => false }).map(nome)).toEqual(["shield"]);
    expect(filtrarItens(itens, { texto: "", filtro: "armas", nome, documento: () => false }).map(nome)).toEqual(["longsword"]);
    expect(filtrarItens(itens, { texto: "", filtro: "protecao", nome, documento: () => false }).map(nome)).toEqual(["shield"]);
  });
  it("documentos têm categoria própria e não aparecem nas outras", () => {
    const doc = (i: { itemId: string }) => i.itemId === "carta";
    expect(filtrarItens(itens, { texto: "", filtro: "documentos", nome, documento: doc }).map(nome)).toEqual(["carta"]);
    expect(filtrarItens(itens, { texto: "", filtro: "outros", nome, documento: doc }).map(nome)).not.toContain("carta");
  });
});
