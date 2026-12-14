import { afterEach, expect, it } from "vitest";
import { definirCatalogoDaCampanha } from "../catalogue/campanha";
import { itemSchema } from "../catalogue/item-schema";
import { descricaoDoExemplar, pesoDoExemplar, valorDoExemplar } from "./exemplar";
import { comVariacao } from "./personalizacao";

afterEach(() => definirCatalogoDaCampanha([], []));
const base = { id: "pao", en: "Bread", nome: "Pão da feira", categoria: "equipamento" as const, raridade: "mundano" as const };
const variacao = { id: "577a6963-4ee4-4ec4-af57-c5bdc40a1773", nome: "Pão de centeio", descricao: "Massa escura e crosta fina." };

it("herda a mecânica do cadastro e mantém a aparência capturada quando a variação é removida", () => {
  const d = itemSchema.parse({ ...base, peso: 1 });
  definirCatalogoDaCampanha([{ item: d, variacoes: [variacao] }], []);
  const exemplar = { id: "ex", itemId: "pao", quantity: 3, ...comVariacao({}, variacao) };
  expect(pesoDoExemplar(exemplar)).toBe(1);
  definirCatalogoDaCampanha([{ item: { ...base, peso: 2, custo: { u: "sp", v: 3 } } }], []);
  expect(pesoDoExemplar(exemplar)).toBe(2);
  expect(valorDoExemplar(exemplar)).toEqual({ u: "sp", v: 3 });
  expect(exemplar.customName).toBe("Pão de centeio");
  expect(descricaoDoExemplar(exemplar)).toBe(variacao.descricao);
});
it("não mostra descrição ou valor que identifiquem uma aparência opaca", () => {
  const exemplar = { id: "ex", itemId: "unid-foo", quantity: 1, ...comVariacao({}, variacao) };
  expect(descricaoDoExemplar(exemplar)).toBe("");
  expect(valorDoExemplar(exemplar)).toBeUndefined();
});
it("preserva as propriedades individuais ao restaurar a aparência", () => {
  expect(comVariacao(comVariacao({ sintonia: false, efeitos: "Marca do mestre" }, variacao)))
    .toMatchObject({ sintonia: false, efeitos: "Marca do mestre", customName: undefined });
});
