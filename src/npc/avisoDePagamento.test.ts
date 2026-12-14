import { expect, it } from "vitest";
import { textoDoPagamento } from "./avisoDePagamento";

it("informa as moedas que saíram, o troco e o saldo resultante", () => {
  expect(textoDoPagamento("Brenna", [{ u: "cp", v: 1 }], { gp: 2 }, { gp: 1, sp: 9, cp: 9 }))
    .toBe("Brenna pagou 1 PC. Saíram 1 PO, troco de 9 PP 9 PC. Saldo: 1 PO 9 PP 9 PC.");
});
it("sem leitura do saldo, informa apenas o valor cobrado", () => {
  expect(textoDoPagamento("Brenna", [{ u: "sp", v: 3 }])).toBe("Brenna pagou 3 PP.");
});
