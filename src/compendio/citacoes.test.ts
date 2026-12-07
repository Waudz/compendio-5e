import { describe, expect, it } from "vitest";
import { blocosComCitacoes, blocosComMarcacao, PREFIXO_CITACAO } from "./textoRico";

const id = "11111111-2222-3333-4444-555555555555";
const guardado = [{ type: "paragraph", content: [{ type: "text", text: `Falei com @[Áldric](${id}) sobre @[Bola de Fogo](magia-fireball).`, styles: {} }], children: [] }];

describe("citações no editor de blocos", () => {
  it("o texto interno já salvo vira ligação com o nome e volta ao mesmo formato ao salvar", () => {
    const editor = blocosComCitacoes(guardado as never) as unknown as typeof guardado;
    const itens = editor[0].content as unknown as { type: string; text?: string; href?: string; content?: { text: string }[] }[];
    expect(itens.map(i => i.text ?? i.content![0].text)).toEqual(["Falei com ", "Áldric", " sobre ", "Bola de Fogo", "."]);
    expect(itens[1].href).toBe(PREFIXO_CITACAO + id);
    expect(itens[3].href).toBe(PREFIXO_CITACAO + "magia-fireball");
    const salvo = blocosComMarcacao(editor as never) as unknown as typeof guardado;
    expect(salvo[0].content.map(i => i.text).join("")).toBe(guardado[0].content[0].text);
  });
});
