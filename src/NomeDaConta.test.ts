import { describe, expect, it } from "vitest";
import { nomeDoEmail } from "./NomeDaConta";

describe("nome da conta", () => {
  it("só o nome vazio ou tirado do e-mail precisa ser pedido", () => {
    expect(nomeDoEmail("brunos142", "brunos142@exemplo.com")).toBe(true);
    expect(nomeDoEmail("", "a@b.co")).toBe(true);
    expect(nomeDoEmail("Bruno", "brunos142@exemplo.com")).toBe(false);
  });
});
