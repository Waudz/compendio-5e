import { expect, it } from "vitest";
import { textoDoValor, valorDoExemplar } from "./exemplar";

it("mostra o valor de uma unidade, dividindo o lote de munição, e preserva o do item próprio", () => {
  expect(textoDoValor(valorDoExemplar({ itemId: "longsword" })!)).toBe("15 PO");
  expect(textoDoValor(valorDoExemplar({ itemId: "arrow" })!)).toBe("5 PC");
  expect(textoDoValor(valorDoExemplar({ itemId: "proprio", proprio: { categoria: "tesouro", valor: { v: 25, u: "gp" } } as never })!, 3)).toBe("75 PO");
  expect(valorDoExemplar({ itemId: "sem-catalogo" })).toBeUndefined();
});
