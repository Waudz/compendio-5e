import { describe, expect, it } from "vitest";
import { apresentarNome, nomeDeExibicao, nomeDoRegistro } from "./nome-exibicao";
import { defaultPublicIdentity, presentation, publicIdentityCard } from "./public-identity";

describe("nome ou alcunha", () => {
  it("o padrão é sempre o nome; a alcunha só aparece no lugar dele quando escolhida", () => {
    expect(nomeDeExibicao("Goblin", "o matador")).toBe("Goblin");
    expect(nomeDeExibicao("Goblin", "o matador", "alias")).toBe("o matador");
    expect(nomeDeExibicao("Goblin", "o matador", "both")).toBe("Goblin, o matador");
    expect(nomeDeExibicao("Goblin", "  ", "alias")).toBe("Goblin");
    expect(apresentarNome("Goblin", "o matador")).toEqual({ nome: "Goblin", alcunha: "o matador" });
    expect(apresentarNome("Goblin", "o matador", "both")).toEqual({ nome: "Goblin, o matador", alcunha: null });
    expect(nomeDoRegistro({ title: "Goblin", category: "npc", fields: { nickname: "o matador", nameDisplay: "alias" } })).toBe("o matador");
    expect(nomeDoRegistro({ title: "Porto", category: "location", fields: { nickname: "Velho", nameDisplay: "alias" } })).toBe("Porto");
  });
  it("o cartão público segue a preferência sem revelar o que o dono ocultou", () => {
    const fonte = { name: "Goblin", alias: "o matador", race: "", characterClass: "", level: "1", portrait: "", display: "alias" };
    expect(presentation(publicIdentityCard(defaultPublicIdentity(), fonte)).nome).toBe("o matador");
    expect(presentation(publicIdentityCard({ ...defaultPublicIdentity(), alias: { mode: "hidden" } }, fonte)).nome).toBe("Goblin");
  });
});
