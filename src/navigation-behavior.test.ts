import { describe, expect, it } from "vitest";
import { createModel, findTab, groupCount, groups, isColumnsOnly, moveToNewColumn } from "./workspace";
import { abaDoRegistro, definirFichaDoJogador, navigate, openAoLado, openContentLink, personagemEmOutraAba } from "./navigation";
import { currentPage, historyOf, visitPage } from "./tabHistory";
import { emptyLayout, openTab } from "./workspace";

const ids = (m: ReturnType<typeof createModel>) => groups(m).map(g => g.getChildren().map(t => t.getId()));

describe("navegação que preserva o espaço de trabalho", () => {
  it("o menu substitui a aba atual; aba nova só quando pedida", () => {
    const m = createModel();
    navigate(m, { kind: "secao", ref: "iniciativa" }, "reuse");
    expect(ids(m)[0]).toEqual(["secao:personagens"]);
    navigate(m, { kind: "secao", ref: "compendio" }, "new");
    expect(ids(m)[0]).toEqual(["secao:personagens", "secao:compendio"]);
    expect(isColumnsOnly(m.toJson())).toBe(true);
  });
  it("consultas criam grupos à direita e preservam a origem", () => {
    const m = createModel();
    openContentLink(m, { kind: "item", ref: "espada" }, "secao:personagens");
    expect(groupCount(m)).toBe(2);
    expect(ids(m)).toEqual([["secao:personagens"], ["item:espada"]]);
    openContentLink(m, { kind: "item", ref: "escudo" }, "secao:personagens");
    expect(groupCount(m)).toBe(2);
    expect(ids(m)[1]).toEqual(["item:espada", "item:escudo"]);
    // Não há terceira coluna: o limite é de dois grupos, inclusive para o usuário.
    expect(moveToNewColumn(m, "item:escudo", "right")).toBe(false);
    openContentLink(m, { kind: "item", ref: "arco" }, "secao:personagens");
    expect(groupCount(m)).toBe(2);
    expect(ids(m)[1]).toEqual(["item:espada", "item:escudo", "item:arco"]);
    expect(isColumnsOnly(m.toJson())).toBe(true);
  });
  it("consulta pode abrir como aba do próprio grupo, sem criar coluna nem duplicar", () => {
    const m = createModel();
    openContentLink(m, { kind: "registro", ref: "julkoun" }, "secao:personagens", false, true);
    expect(ids(m)).toEqual([["secao:personagens", "registro:julkoun"]]);
    openContentLink(m, { kind: "registro", ref: "julkoun" }, "secao:personagens");
    expect(ids(m).flat().filter(x => x === "registro:julkoun")).toHaveLength(1);
    expect(isColumnsOnly(m.toJson())).toBe(true);
  });
  it("não duplica consulta existente", () => {
    const m = createModel();
    openContentLink(m, { kind: "item", ref: "espada" });
    openContentLink(m, { kind: "item", ref: "espada" });
    expect(ids(m).flat().filter(x => x === "item:espada")).toHaveLength(1);
    expect(findTab(m, "item:espada")).toBeTruthy();
  });
  it("celular abre conteúdo no grupo atual sem dividir a tela", () => {
    const m = createModel();
    openContentLink(m, { kind: "item", ref: "espada" }, "secao:personagens", true);
    expect(groupCount(m)).toBe(1);
    expect(ids(m)[0]).toEqual(["secao:personagens", "item:espada"]);
  });
});

describe("ficha de monstro no outro grupo (Iniciativa)", () => {
  const monstro = { kind: "monstro" as const, ref: "goblin", title: "Goblin" };
  it("cria o segundo grupo, reutiliza a ficha da mesma definição e não duplica", () => {
    const m = createModel(emptyLayout());
    openTab(m, { kind: "secao", ref: "iniciativa" });
    const origem = findTab(m, "secao:iniciativa")!.getId();
    openAoLado(m, monstro, origem);
    expect(groupCount(m)).toBe(2);
    expect(findTab(m, "monstro:goblin")!.getParent()).not.toBe(findTab(m, origem)!.getParent());
    expect(openAoLado(m, monstro, origem).action).toBe("selected");   // Goblin 1 e Goblin 2: a mesma ficha
    openAoLado(m, { kind: "monstro", ref: "troll", title: "Troll" }, origem);
    expect(groupCount(m)).toBe(2);
    expect(findTab(m, "monstro:troll")!.getParent()).toBe(findTab(m, "monstro:goblin")!.getParent());
  });
  it("ficha já aberta no grupo do combate passa para o outro grupo, sem cobrir a Iniciativa", () => {
    const m = createModel(emptyLayout());
    openTab(m, monstro);
    openTab(m, { kind: "secao", ref: "iniciativa" });
    openAoLado(m, monstro, "secao:iniciativa");
    expect(groupCount(m)).toBe(2);
    expect(findTab(m, "monstro:goblin")!.getParent()).not.toBe(findTab(m, "secao:iniciativa")!.getParent());
  });
});

describe("o personagem ativo do jogador tem uma instância só", () => {
  const ficha = { kind: "secao" as const, ref: "meus-personagens" };
  const preparar = (ativa: string | null = "novo-1") => {
    const m = createModel(emptyLayout());
    definirFichaDoJogador({ ficha: () => ativa, modelo: () => m });
    navigate(m, ficha);
    visitPage(m, "secao:meus-personagens", { kind: "criador", ref: "novo-1" });   // criado a partir da própria Ficha
    return m;
  };
  const paginas = (m: ReturnType<typeof createModel>) => groups(m).flatMap(g => g.getChildren().map(t => currentPage(findTab(m, t.getId())!).kind));

  it("o menu Ficha reaproveita a aba do personagem, guardando o histórico", () => {
    const m = preparar();
    expect(navigate(m, ficha)).toEqual({ action: "selected", tabId: "secao:meus-personagens" });
    expect(paginas(m)).toEqual(["secao"]);
    expect(historyOf(findTab(m, "secao:meus-personagens")!).pages.map(p => p.kind)).toEqual(["secao", "criador", "secao"]);
  });
  it("com alteração pendente a aba é só selecionada; abrir o personagem de outro lugar foca a própria Ficha", () => {
    const m = preparar();
    navigate(m, ficha, "reuse", id => id === "criador:novo-1");
    expect(paginas(m)).toEqual(["criador"]);
    const n = preparar();
    navigate(n, ficha);
    expect(openContentLink(n, { kind: "ficha", ref: "novo-1" }, "secao:meus-personagens").action).toBe("selected");
    expect(paginas(n)).toEqual(["secao"]);
    expect(groupCount(n)).toBe(1);
  });
  it("outro personagem continua com a própria aba, e o mestre não é afetado", () => {
    const m = preparar("novo-1");
    navigate(m, ficha);
    openContentLink(m, { kind: "ficha", ref: "outro" }, "secao:meus-personagens");
    expect(paginas(m).sort()).toEqual(["ficha", "secao"]);
    expect(personagemEmOutraAba("outro")).toBe(true);
    expect(personagemEmOutraAba("novo-1")).toBe(false);
    definirFichaDoJogador({ ficha: () => null, modelo: () => m });
    expect(abaDoRegistro(m, { kind: "ficha", ref: "novo-1" })).toBeUndefined();
  });
});


describe("colapsarEmUmaAba (computador: sem abas nem colunas)", () => {
  it("mantém só a página selecionada, sem fixação", async () => {
    const { createModel, defaultLayout, groups } = await import("./workspace");
    const { colapsarEmUmaAba, navigate, setPinned } = await import("./navigation");
    const m = createModel(defaultLayout());
    navigate(m, { kind: "secao", ref: "diario" }, "new");
    navigate(m, { kind: "secao", ref: "iniciativa" }, "newPinned");
    expect(colapsarEmUmaAba(m)).toBe(true);
    let tabs = 0; m.visitNodes(n => { if (n.getType() === "tab") tabs++; });
    expect(tabs).toBe(1); expect(groups(m)).toHaveLength(1);
    const t = m.getActiveTabset()!.getSelectedNode() as import("flexlayout-react").TabNode;
    expect((t.getConfig() as { pinned?: boolean })?.pinned).toBeFalsy();
    expect(colapsarEmUmaAba(m)).toBe(false);
    void setPinned;
  });
});
