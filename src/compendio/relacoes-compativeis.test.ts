// Só as relações que fazem sentido entre as categorias e os tipos são oferecidas; o inverso sai automaticamente.
import { describe, expect, it } from "vitest";
import { montarRelacao, opcoesDeRelacao, podeConterLocal, RELACOES } from "./relacoes";

const nomes = (a?: string, b?: string, tipos = {}) => opcoesDeRelacao(a, b, tipos).map(o => o.rotulo);
describe("relações compatíveis", () => {
  it("pessoa e local, nos dois sentidos", () => {
    expect(nomes("npc", "location")).toEqual(["Fundador de", "Proprietário de", "Antigo proprietário de", "Reside em", "Nasceu em", "Trabalha em", "Frequenta", "Governa", "Relacionado"]);
    expect(nomes("location", "npc")).toEqual(["Fundado por", "Proprietário", "Antigo proprietário", "Habitante", "Natural do local", "Funcionário", "Frequentador", "Governante", "Relacionado"]);
  });
  it("o tipo do local limita: bar não é naturalidade nem se governa; em residência só se mora ou se é dono", () => {
    const bar = nomes("npc", "location", { alvo: "Bar" });
    expect(bar).toContain("Trabalha em"); expect(bar).not.toContain("Nasceu em"); expect(bar).not.toContain("Governa");
    expect(nomes("npc", "location", { alvo: "Residência" })).toEqual(["Fundador de", "Proprietário de", "Antigo proprietário de", "Reside em", "Relacionado"]);
  });
  it("organização: membro (liderança é cargo, não relação), sede, aliado e inimigo sem opção repetida", () => {
    expect(nomes("npc", "organization")).toEqual(["Integra", "Fundador de", "Trabalha em", "Governa", "Aliado", "Inimigo", "Credor", "Devedor", "Parceiro comercial", "Prisioneiro", "Rival", "Relacionado"]);
    expect(nomes("organization", "location")).toContain("Sede");
  });
  it("entre pessoas: profissionais, hierárquicas, familiares e sociais, com a inversa e sem opção repetida", () => {
    const opcoes = opcoesDeRelacao("npc", "character"), rotulos = opcoes.map(o => o.rotulo);
    for (const nome of ["Empregador", "Funcionário", "Superior", "Subordinado", "Mestre", "Aprendiz", "Mentor", "Discípulo", "Líder", "Seguidor", "Guarda-costas", "Protegido", "Criador", "Criação",
      "Captor", "Prisioneiro", "Credor", "Devedor", "Rival", "Amigo", "Conhecido", "Parceiro comercial", "Pai/Mãe", "Filho(a)", "Irmão(ã)", "Cônjuge", "Tio(a)", "Sobrinho(a)", "Avô/Avó", "Neto(a)", "Primo(a)", "Aliado", "Inimigo", "Relacionado"])
      expect(rotulos.filter(r => r === nome), nome).toHaveLength(1);
    expect([...new Set(opcoes.map(o => o.grupo))].sort()).toEqual(["Familiares", "Hierárquicas", "Outras", "Profissionais", "Sociais"]);
    expect(montarRelacao("parent:b", "filho", "pai", { ida: "", volta: "" })).toEqual({ source: "pai", target: "filho", kind: "parent", label: "Pai/Mãe", inverse: "Filho(a)" });
    expect(new Set(RELACOES.map(r => r.kind)).size).toBe(RELACOES.length);
    for (const r of RELACOES) { expect(r.kind).toMatch(/^[a-z-]{1,30}$/); expect(["author", "recipient", "creator"]).not.toContain(r.kind); }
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
    expect(montarRelacao("originates:a", "p", "l", vazio, { atual: "npc", alvo: "location" })).toEqual({ source: "p", target: "l", kind: "originates", label: "Nasceu em", inverse: "Natural do local" });
    expect(montarRelacao("resident:b", "l", "p", vazio, { atual: "location", alvo: "npc" })).toMatchObject({ source: "p", target: "l", label: "Reside em", inverse: "Habitante" });
    expect(montarRelacao("member:b", "o", "p", vazio)).toMatchObject({ source: "p", target: "o", label: "Integra", inverse: "Membro" });
  });
});
