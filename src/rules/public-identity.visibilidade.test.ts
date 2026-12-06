import { describe, expect, it } from "vitest";
import { defaultPublicIdentity, publicIdentityCard } from "./public-identity";

const origem = { name: "Thorin", alias: "Escudo", race: "Meio-elfo", characterClass: "Mago", level: "3", portrait: "" };

describe("regras definitivas de visibilidade", () => {
  it("só nome e raça apresentam outra informação; classe e nível são sempre os da ficha", () => {
    const card = publicIdentityCard({ ...defaultPublicIdentity(), name: { mode: "custom", value: "Viajante" }, race: { mode: "custom", value: "Humano" },
      characterClass: { mode: "custom", value: "Bardo" }, level: { mode: "hidden" }, alias: { mode: "custom", value: "Outra" } }, origem);
    expect(card).toMatchObject({ name: "Viajante", race: "Humano", characterClass: "Mago", level: "3", alias: null });
    expect(JSON.stringify(card)).not.toMatch(/Thorin|Meio-elfo|Escudo|Bardo|Outra/);
  });
  it("oculto não revela o verdadeiro", () => {
    const card = publicIdentityCard({ ...defaultPublicIdentity(), name: { mode: "hidden" }, race: { mode: "hidden" } }, origem);
    expect(card).toMatchObject({ name: null, race: null, alias: "Escudo" });
  });
});
