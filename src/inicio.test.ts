// Funções puras do Início: data de Harptos, primeiro parágrafo, resumo e visibilidade por papel.
import { describe, expect, it } from "vitest";
import { OPCOES_DE_MES, formatarDataHarptos, ordemDaData, maisRecenteCompartilhada, previaTexto, primeiroParagrafo, resumirTexto, resumoDoDiario, primeiroTituloDoDiario, type EntradaDiario } from "./inicio";

const txt = (text: string) => ({ type: "text", text, styles: {} });
const par = (t: string) => ({ type: "paragraph", content: [txt(t)] });

describe("formatarDataHarptos", () => {
  it("formata no calendário de Harptos", () => {
    expect(formatarDataHarptos({ dia: 3, mes: 12, ano: 1491 })).toBe("3 de Nightal, 1491 DR");
    expect(formatarDataHarptos({ dia: 30, mes: 1, ano: 1492 })).toBe("30 de Hammer, 1492 DR");
  });
  it("festividades não têm dia e Shieldmeet só vale a cada quatro anos", () => {
    expect(formatarDataHarptos({ festa: "festival-da-lua", ano: 1491 })).toBe("Festival da Lua, 1491 DR");
    expect(formatarDataHarptos({ festa: "shieldmeet", ano: 1492 })).toBe("Shieldmeet, 1492 DR");
    expect(formatarDataHarptos({ festa: "shieldmeet", ano: 1491 })).toBeNull();
    expect(OPCOES_DE_MES.map(o => o.rotulo).join()).toBe("Hammer,Midwinter,Alturiak,Ches,Tarsakh,Greengrass,Mirtul,Kythorn,Flamerule,Midsummer,Shieldmeet,Eleasis,Eleint,Highharvestide,Marpenoth,Uktar,Festival da Lua,Nightal");
    expect(ordemDaData({ festa: "festival-da-lua", ano: 1491 })).toBeGreaterThan(ordemDaData({ dia: 30, mes: 11, ano: 1491 }));
    expect(ordemDaData({ festa: "festival-da-lua", ano: 1491 })).toBeLessThan(ordemDaData({ dia: 1, mes: 12, ano: 1491 }));
  });
  it("data ausente ou inválida não vira texto inventado", () => {
    for (const d of [null, undefined, {}, { dia: 0, mes: 1, ano: 1491 }, { dia: 31, mes: 1, ano: 1491 }, { dia: 1, mes: 13, ano: 1491 }, { dia: 1.5, mes: 1, ano: 1491 }])
      expect(formatarDataHarptos(d as never)).toBeNull();
  });
});

describe("primeiroParagrafo", () => {
  it("ignora imagens, títulos, listas, metadados e parágrafos vazios", () => {
    const blocos = [{ type: "image", props: { url: "x" } }, { type: "heading", content: [txt("Título")] }, par("   "), { type: "paragraph", content: [] },
      { type: "bulletListItem", content: [txt("item")] }, par("O grupo chegou a Neverwinter."), par("Segundo.")];
    expect(primeiroParagrafo(blocos)).toBe("O grupo chegou a Neverwinter.");
  });
  it("junta trechos formatados e normaliza espaços", () => {
    expect(primeiroParagrafo([{ type: "paragraph", content: [txt("Uma  "), { type: "link", content: [txt("noite")] }, txt("\n escura")] }])).toBe("Uma noite escura");
  });
  it("sem parágrafo textual => null", () => {
    expect(primeiroParagrafo([{ type: "image" }, par("")])).toBeNull();
    expect(primeiroParagrafo(null)).toBeNull(); expect(primeiroParagrafo([])).toBeNull();
  });
});

describe("resumirTexto", () => {
  it("não corta texto curto e corta em palavra com reticências", () => {
    expect(resumirTexto("curto", 20)).toBe("curto");
    expect(resumirTexto("um texto bem comprido aqui", 14)).toBe("um texto bem…");
  });
});

describe("maisRecenteCompartilhada", () => {
  const e = (id: string, publicada: boolean, atualizadaEm: string): EntradaDiario => ({ id, titulo: id, publicada, atualizadaEm, conteudo: [] });
  const lista = [e("a", true, "2026-01-01"), e("b", false, "2026-03-01"), e("c", true, "2026-02-01")];
  it("só entram as compartilhadas", () => expect(maisRecenteCompartilhada(lista)?.id).toBe("c"));
  it("sem entradas acessíveis => null", () => { expect(maisRecenteCompartilhada([e("x", false, "2026-01-01")])).toBeNull(); expect(maisRecenteCompartilhada([])).toBeNull(); });
});

describe("previaTexto (cartões e listas)", () => {
  const h = (t: string) => ({ type: "heading", content: [txt(t)] });
  it("inclui títulos e parágrafos (os dois primeiros blocos com texto), ignorando imagens e vazios", () => {
    expect(previaTexto([{ type: "image" }, par(" "), h("Titulo"), par("Ola, tudo bem?"), par("terceiro")])).toBe("Titulo · Ola, tudo bem?");
  });
  it("só título, só lista, ou nada", () => {
    expect(previaTexto([h("Só título")])).toBe("Só título");
    expect(previaTexto([{ type: "bulletListItem", content: [txt("item")] }])).toBe("item");
    expect(previaTexto([{ type: "image" }, par("")])).toBeNull(); expect(previaTexto(null)).toBeNull();
  });
});

describe("resumoDoDiario", () => {
  const p = (t: string, bold = false) => ({ type: "paragraph", content: [{ type: "text", text: t, styles: bold ? { bold: true } : {} }] });
  it("pula títulos disfarçados e junta parágrafos", () => {
    const r = resumoDoDiario([{ type: "heading", content: [{ type: "text", text: "Capítulo" }] }, p("Prólogo"), p("O grupo chegou aos portões."), p("Uma névoa cobria tudo.")] as never);
    expect(r).toBe("O grupo chegou aos portões. Uma névoa cobria tudo.");
  });
  it("sem texto corrido cai no primeiro parágrafo", () => { expect(resumoDoDiario([p("Prólogo")] as never)).toBe("Prólogo"); });
});

describe("primeiroTituloDoDiario", () => {
  const p = (t: string) => ({ type: "paragraph", content: [{ type: "text", text: t }] });
  it("pega título de seção antes do texto", () => { expect(primeiroTituloDoDiario([{ type: "heading", content: [{ type: "text", text: "Prólogo" }] }, p("Texto corrido aqui.")] as never)).toBe("Prólogo"); });
  it("sem título antes do texto, nada", () => { expect(primeiroTituloDoDiario([p("Texto corrido aqui, com fim.")] as never)).toBeNull(); });
});
