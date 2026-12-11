import { expect, it } from "vitest";
import { abrirNoHistorico, avancarNoHistorico, novoHistorico, voltarNoHistorico } from "./historicoDeSelecao";

it("lista → Brenna → Goro volta na ordem inversa e avança de novo; reabrir o mesmo não duplica", () => {
  let h = abrirNoHistorico(abrirNoHistorico(novoHistorico<string>(), "brenna"), "goro");
  expect(abrirNoHistorico(h, "goro")).toBe(h);
  h = voltarNoHistorico(h); expect(h.atual).toBe("brenna");
  h = voltarNoHistorico(h); expect(h.atual).toBeUndefined();
  expect(voltarNoHistorico(h)).toBe(h);
  h = avancarNoHistorico(h); expect(h.atual).toBe("brenna");
  h = avancarNoHistorico(h); expect(h.atual).toBe("goro");
});
