// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { convitePendente, esquecerConvite, guardarConvite } from "./convite";

const url = (convite?: string) => window.history.replaceState({}, "", convite ? `/?convite=${convite}` : "/");
afterEach(() => { esquecerConvite(); url(); });

describe("convite sem digitar código", () => {
  it("abrir o link guarda o código, que continua valendo depois que o endereço muda", () => {
    url("abcdefgh2345"); guardarConvite(); url();
    expect(convitePendente()).toBe("ABCDEFGH2345");
    esquecerConvite();
    expect(convitePendente()).toBe("");
  });
  it("o código guardado na conta só vale para quem não está em campanha nenhuma", () => {
    expect(convitePendente("ABCDEFGH2345", true)).toBe("ABCDEFGH2345");
    expect(convitePendente("ABCDEFGH2345", false)).toBe("");
    expect(convitePendente("qualquer coisa", true)).toBe("");
  });
});
