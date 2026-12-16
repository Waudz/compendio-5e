import { describe, expect, it } from "vitest";
import { caminhoDaMiniatura, reduzirParaEnvio } from "./reduzir";

const cid = "11111111-2222-4333-8444-555555555555", eid = "66666666-7777-4888-8999-aaaaaaaaaaaa";
describe("miniatura das imagens dos registros", () => {
  it("troca só o primeiro dígito do nome e é reversível", () => {
    const p = `${cid}/${eid}/0a1b2c3d-1111-4222-8333-444444444444`, m = caminhoDaMiniatura(p);
    expect(m).toBe(`${cid}/${eid}/8a1b2c3d-1111-4222-8333-444444444444`);
    expect(caminhoDaMiniatura(m)).toBe(p);
  });
  it("caminho fora do padrão fica como está", () => { expect(caminhoDaMiniatura("qualquer/coisa")).toBe("qualquer/coisa"); });
  it("sem suporte do navegador, envia o original e nenhuma miniatura", async () => {
    const f = new File([new Uint8Array(10)], "a.png", { type: "image/png" });
    const r = await reduzirParaEnvio(f);
    expect(r.grande).toBe(f); expect(r.miniatura).toBeNull();
  });
});
