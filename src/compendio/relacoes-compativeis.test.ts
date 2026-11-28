// Só as relações que fazem sentido entre as categorias e os tipos são oferecidas; o inverso sai automaticamente.
import { describe, expect, it } from "vitest";
import { montarRelacao, opcoesDeRelacao, podeConterLocal } from "./relacoes";

const nomes = (a?: string, b?: string, tipos = {}) => opcoesDeRelacao(a, b, tipos).map(o => o.rotulo);
describe("relações compatíveis", () => {
  it("pessoa e local, nos dois sentidos", () => {
    expect(nomes("npc", "location")).toEqual(["Fundador de", "Proprietário de", "Antigo proprietário de", "Reside em", "Naturalidade", "Trabalha em", "Frequenta", "Governa", "Relacionado"]);
    expect(nomes("location", "npc")).toEqual(["Fundado por", "Proprietário", "Antigo proprietário", "Habitante", "Natural do local", "Funcionário", "Frequentador", "Governante", "Relacionado"]);
  });
  it("o tipo do local limita: bar não é naturalidade nem se governa; em residência só se mora ou se é dono", () => {
    const bar = nomes("npc", "location", { alvo: "Bar" });
    expect(bar).toContain("Trabalha em"); expect(bar).not.toContain("Naturalidade"); expect(bar).not.toContain("Governa");
    expect(nomes("npc", "location", { alvo: "Residência" })).toEqual(["Fundador de", "Proprietário de", "Antigo proprietário de", "Reside em", "Relacionado"]);
  });
  it("organização: membro (liderança é cargo, não relação), sede, aliado e inimigo sem opção repetida", () => {
    expect(nomes("npc", "organization")).toEqual(["Integra", "Fundador de", "Trabalha em", "Governa", "Aliado", "Inimigo", "Relacionado"]);
    expect(nomes("organization", "location")).toContain("Sede");
    expect(nomes("npc", "npc")).toEqual(["Aliado", "Inimigo", "Relacionado"]);
  });
  it("hierarquia: escala não se inverte; natural e construção cabem em qualquer lugar", () => {
    expect(podeConterLocal("Região", "Vila")).toBe(true);
    expect(podeConterLocal("Vila", "Taverna")).toBe(true);
    expect(podeConterLocal("Taverna", "Vila")).toBe(false);
    expect(podeConterLocal("Cidade", "Continente")).toBe(false);
    expect(podeConterLocal("Cidade", "Caverna")).toBe(true);
    expect(podeConterLocal(undefined, "Vila")).toBe(true);
    expect(nomes("location", "location", { atual: "Taverna", alvo: "Vila" })).toEqual(["Local superior", "Relacionado"]);
    expect(nomes("discovery", "location")).toContain("Descoberta em");
  });
  it("monta o par com o inverso", () => {
    const vazio = { ida: "", volta: "" };
    expect(montarRelacao("originates:a", "p", "l", vazio, { atual: "npc", alvo: "location" })).toEqual({ source: "p", target: "l", kind: "originates", label: "Naturalidade", inverse: "Natural do local" });
    expect(montarRelacao("resident:b", "l", "p", vazio, { atual: "location", alvo: "npc" })).toMatchObject({ source: "p", target: "l", label: "Reside em", inverse: "Habitante" });
    expect(montarRelacao("member:b", "o", "p", vazio)).toMatchObject({ source: "p", target: "o", label: "Integra", inverse: "Membro" });
  });
});
