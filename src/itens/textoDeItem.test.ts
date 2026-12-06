import { describe, expect, it } from "vitest";
import textos from "../catalogue/data/srd-2014-item-descriptions.json";
import { paragrafosDoItem } from "./TextoDeItem";

describe("descrições em parágrafos", () => {
  it("não perde nem altera nenhuma palavra das regras", () => {
    const limpo = (t: string) => t.replace(/\s+/g, " ").trim();
    for (const [id, texto] of Object.entries(textos.descricoes as Record<string, string>)) expect(paragrafosDoItem(texto).join(" "), id).toBe(limpo(texto));
  });
  it("separa os assuntos da Espada Afiada", () => expect(paragrafosDoItem((textos.descricoes as Record<string, string>)["sword-of-sharpness"]).length).toBeGreaterThan(1));
});
