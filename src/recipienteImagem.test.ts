import { describe, expect, it } from "vitest";
import { lerRecipientes } from "./loot";

describe("imagem própria do recipiente", () => {
  const base = { id: "r", nome: "Baú", itens: [] };
  it("mantém imagens enviadas ou https e descarta valores inseguros", () => {
    expect(lerRecipientes([{ ...base, imagem: "storage:ca/bau.png" }])![0].imagem).toBe("storage:ca/bau.png");
    expect(lerRecipientes([{ ...base, imagem: "https://exemplo.com/a.png" }])![0].imagem).toBe("https://exemplo.com/a.png");
    expect(lerRecipientes([{ ...base, imagem: "javascript:alert(1)" }])![0].imagem).toBeUndefined();
    expect(lerRecipientes([base])![0].imagem).toBeUndefined();   // sem imagem: ícone do tipo
  });
});
