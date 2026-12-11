import { Gem } from "lucide-react";
import { expect, it } from "vitest";
import { iconeDaCategoria, iconeDeItem } from "./iconesDeEntidade";

it("joia, pedra ou arte usa o diamante pela categoria, qualquer que seja o nome", () => {
  for (const nome of ["Anel de ouro", "Colar de pérolas", "Bracelete", "Taça de prata", "Quadro antigo"]) {
    expect(iconeDeItem(nome, "tesouro")).toBe(Gem);
    expect(iconeDeItem(nome, "Joia, pedra ou arte")).toBe(Gem);
  }
  expect(iconeDaCategoria("tesouro")).toBe(Gem);
  expect(iconeDeItem("Anel de proteção", "Item mágico")).not.toBe(Gem);
});
