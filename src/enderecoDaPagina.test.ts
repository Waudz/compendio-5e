import { describe, expect, it } from "vitest";
import { fragmentoDaPagina, lerEndereco, urlDaPagina } from "./enderecoDaPagina";

describe("endereço da página", () => {
  it("ida e volta", () => {
    const f = fragmentoDaPagina({ kind: "secao", ref: "iniciativa" }, "abc-123");
    expect(lerEndereco(f)).toEqual({ spec: { kind: "secao", ref: "iniciativa" }, campanha: "abc-123" });
  });
  it("rascunhos e lixo não têm endereço", () => {
    expect(fragmentoDaPagina({ kind: "criador", ref: "novo-1" })).toBe("");
    expect(lerEndereco("#access_token=x")).toBeNull();
    expect(lerEndereco("#p=secao:inexistente")).toBeNull();
  });
  it("monta a url sem o convite", () => {
    const u = urlDaPagina({ kind: "secao", ref: "diario" }, null, { origin: "https://x.io", pathname: "/compendio-5e/" } as Location);
    expect(u).toBe("https://x.io/compendio-5e/#p=secao%3Adiario");
  });
});
