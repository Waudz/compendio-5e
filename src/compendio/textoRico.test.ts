import { describe, expect, it } from "vitest";
import { blocosParaMarcacao, marcacaoParaBlocos, PREFIXO_CITACAO } from "./textoRico";

const ID = "123e4567-e89b-12d3-a456-426614174000";
describe("texto narrativo no editor de blocos", () => {
  it("citações viram ligações com o nome (sem ID visível) e voltam idênticas", () => {
    const texto = `Vive em @[Daggerford](${ID}).\n\n## Passado\nFoi guarda de @[Neverwinter](${ID}) e ferreiro.\n\nÚltima linha.`;
    const blocos = marcacaoParaBlocos(texto);
    expect(blocos.map(b => b.type)).toEqual(["paragraph", "heading", "paragraph", "paragraph"]);
    const visivel = JSON.stringify(blocos).match(/"text":"[^"]*"/g)!.join("");
    expect(visivel).toContain("Daggerford");
    expect(visivel).not.toContain(ID);
    expect(JSON.stringify(blocos)).toContain(PREFIXO_CITACAO + ID);
    expect(blocosParaMarcacao(blocos)).toBe(texto);
  });
  it("texto vazio, só espaços e ligações comuns não quebram", () => {
    expect(marcacaoParaBlocos("")).toEqual([]);
    expect(blocosParaMarcacao([])).toBe("");
    const comum = [{ type: "paragraph", content: [{ type: "link", href: "https://exemplo.com", content: [{ type: "text", text: "site", styles: {} }] }] }];
    expect(blocosParaMarcacao(comum as never)).toBe("site");
    expect(blocosParaMarcacao([{ type: "paragraph", content: [] }, { type: "paragraph", content: [{ type: "text", text: "  ", styles: {} }] }] as never)).toBe("");
  });
});
