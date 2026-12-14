import { expect, it } from "vitest";
import { lootDoDeposito, depositoDoPreparado } from "../recipientePreparado";
import { itemLootValido } from "../loot";
import { descricaoDoExemplar } from "./exemplar";
import { comPersonalizacao } from "./PersonalizarExemplar";
import { descricaoGravada, MARCA_DE_DESCRICAO, nomeGravado, personalizacaoDaVariacao } from "./personalizacao";

it("só grava o que difere do original", () => {
  expect(nomeGravado("Adaga +1", "Adaga +1")).toBeUndefined();
  expect(nomeGravado(" Presa da Serpente ", "Adaga +1")).toBe("Presa da Serpente");
  expect(descricaoGravada("", "texto")).toBeUndefined();
});
it("a descrição própria substitui a do catálogo; a nota comum continua somada; restaurar limpa", () => {
  const base = { id: "a", itemId: "dagger", quantity: 1 };
  expect(descricaoDoExemplar({ ...base, description: MARCA_DE_DESCRICAO + "Lâmina curva" })).toBe("Lâmina curva");
  expect(descricaoDoExemplar({ ...base, description: "Veio do baú" })).toContain("Veio do baú");
  expect(comPersonalizacao({ ...base, customName: "X", description: MARCA_DE_DESCRICAO + "y" }, {})).toEqual(base);
  expect(comPersonalizacao({ ...base, description: "nota" }, {})).toEqual({ ...base, description: "nota" });
});
it("o nome próprio acompanha o tesouro preparado e volta da janela do recipiente", () => {
  const item = itemLootValido({ id: "l", itemId: "dagger", nome: "Presa da Serpente", apelido: "Presa da Serpente", quantidade: 1 })!;
  const d = depositoDoPreparado({ id: "r", nome: "Baú", itens: [item] });
  expect(d.items[0]).toMatchObject({ customName: "Presa da Serpente" });
  expect(lootDoDeposito([item], d.items, {})[0]).toMatchObject({ nome: "Presa da Serpente", apelido: "Presa da Serpente" });
});

it("a variação preserva a definição e materializa somente a aparência adquirida", () => {
  const variacao = { id: "coelho", nome: "Ensopado de coelho", descricao: "Com legumes", imageId: "imagem" };
  const base = { id: "a", itemId: "refeicao-modesta", quantity: 2, customName: undefined as string | undefined };
  const adquirido = comPersonalizacao(base, personalizacaoDaVariacao(variacao, "Refeição modesta"));
  variacao.nome = "Sopa";
  expect(adquirido).toMatchObject({ ...base, customName: "Ensopado de coelho", description: MARCA_DE_DESCRICAO + "Com legumes", imageId: "imagem" });
  expect(personalizacaoDaVariacao({ id: "padrao", nome: "Refeição modesta" }, "Refeição modesta").customName).toBeUndefined();
});
