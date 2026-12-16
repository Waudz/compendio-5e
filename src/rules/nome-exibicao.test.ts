import { describe, expect, it } from "vitest";
import { apresentarNome, apresentarNomeDaFicha, nomeDeExibicao, nomeDoRegistro } from "./nome-exibicao";
import { defaultPublicIdentity, presentation, publicIdentityCard } from "./public-identity";

describe("nome ou alcunha", () => {
  it("o padrão é sempre o nome; a alcunha só aparece no lugar dele quando escolhida", () => {
    expect(nomeDeExibicao("Goblin", "o matador")).toBe("Goblin");
    expect(nomeDeExibicao("Goblin", "o matador", "alias")).toBe("o matador");
    expect(nomeDeExibicao("Goblin", "o matador", "both")).toBe("Goblin, o matador");
    expect(nomeDeExibicao("Goblin", "  ", "alias")).toBe("Goblin");
    expect(apresentarNome("Goblin", "o matador")).toEqual({ nome: "Goblin", alcunha: null });
    expect(apresentarNome("Goblin", "o matador", "both")).toEqual({ nome: "Goblin", alcunha: "o matador" });
    expect(nomeDoRegistro({ title: "Goblin", category: "npc", fields: { nickname: "o matador", nameDisplay: "alias" } })).toBe("o matador");
    expect(nomeDoRegistro({ title: "Porto", category: "location", fields: { nickname: "Velho", nameDisplay: "alias" } })).toBe("Porto");
  });
  it("o cartão público segue a preferência sem revelar o que o dono ocultou", () => {
    const fonte = { name: "Goblin", alias: "o matador", race: "", characterClass: "", level: "1", portrait: "", display: "alias" };
    expect(presentation(publicIdentityCard(defaultPublicIdentity(), fonte)).nome).toBe("o matador");
    expect(presentation(publicIdentityCard({ ...defaultPublicIdentity(), alias: { mode: "hidden" } }, fonte)).nome).toBe("Goblin");
  });
});

describe("nome na ficha (dono e mestre)", () => {
  it("com 'só a alcunha', quem lê a ficha vê o nome real e a alcunha à parte", () => {
    expect(apresentarNome("Aelarion Silvaris", "Caleb Hawke", "alias")).toEqual({ nome: "Caleb Hawke", alcunha: null });
    expect(apresentarNomeDaFicha("Aelarion Silvaris", "Caleb Hawke", "alias")).toEqual({ nome: "Aelarion Silvaris", alcunha: "Caleb Hawke" });
    expect(apresentarNomeDaFicha("Aelarion Silvaris", undefined, "alias")).toEqual({ nome: "Aelarion Silvaris", alcunha: null });
  });
});

import { fichasDaPrevia } from "../personagensCampanha";
describe("fichasDaPrevia", () => {
  it("na visão de jogador deixa só as fichas de NPC", async () => {
    const api = { listar: async () => ({ ok: true as const, data: [{ id: "a", npc: false }, { id: "b", npc: true }] }) } as never;
    const r = await (fichasDaPrevia(api, true) as { listar: (c: string) => Promise<{ ok: boolean; data: { id: string }[] }> }).listar("c");
    expect(r.data.map(x => x.id)).toEqual(["b"]);
    expect(fichasDaPrevia(api, false)).toBe(api);
  });
});
