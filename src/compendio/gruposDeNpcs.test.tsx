// @vitest-environment jsdom
// Grupos de NPCs (0057) e sincronização dos fixados com o servidor.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderApp, me, memoryStorage } from "../testUtils";
import { activeKey } from "../CampaignsContext";
import type { CampaignApi, Membership } from "../campaigns";
import { codexDemo } from "../dev/codexDemo";
import { registrosEmMemoria } from "../registrosMemoria";
import { apiDePrevia } from "./apiDePrevia";
import { sincronizarFixados } from "./fixados";
import type { CodexApi } from "./conhecimento";

beforeEach(() => {
  vi.stubGlobal("localStorage", memoryStorage()); vi.stubGlobal("sessionStorage", memoryStorage());
  localStorage.setItem(activeKey(me.id), "ca");
  window.history.pushState({}, "", "/");
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 1000, bottom: 800, width: 1000, height: 800, toJSON() {} } as DOMRect);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const base = { systemId: "dnd5e-2014", description: [], secret: "", framing: { zoom: 1, x: 50, y: 50 }, registered: true, category: "npc" as const, fields: {} };
const membership: Membership = { role: "mestre", campaign: { id: "ca", name: "Mesa", description: "", created_at: "" } as never };

describe("grupos de NPCs: interface do mestre", () => {
  it("cria grupo, escolhe NPCs, filtra a página principal, aparece entre fixados e todos, e excluir não apaga NPCs", async () => {
    const codex = codexDemo(true, "ca");
    for (const t of ["Dain", "Brann", "Eira"]) await codex.save("ca", null, 0, { ...base, title: t });
    await renderApp({ codex, registros: registrosEmMemoria("mestre"), api: { list: async () => ({ ok: true, data: [membership] }) } as unknown as CampaignApi });
    fireEvent.click(within(screen.getByRole("navigation", { name: "Menu principal" })).getByRole("button", { name: "Personagens" }));
    await screen.findByRole("region", { name: "NPCs" }, { timeout: 4000 });

    // sem grupos automáticos: só o convite para criar
    // "Novo grupo" abre direto a criação; ao criar, o grupo é selecionado e a janela já permite escolher os NPCs
    fireEvent.click(await screen.findByRole("button", { name: "Novo grupo" }));
    const nova = await screen.findByRole("dialog", { name: "Novo grupo" });
    fireEvent.change(within(nova).getByLabelText("Nome do grupo"), { target: { value: "Daggerford" } });
    fireEvent.click(within(nova).getByRole("button", { name: "Criar grupo" }));
    const janela = await screen.findByRole("dialog", { name: "Gerenciar grupos" });
    const detalhe = await within(janela).findByRole("region", { name: "Grupo Daggerford" });
    await screen.findByRole("heading", { name: "Daggerford", level: 1 });
    expect(within(janela).getByRole("button", { name: /^Daggerford/ }).getAttribute("aria-pressed")).toBe("true");
    // sem checkboxes permanentes: os integrantes entram por um seletor pesquisável de seleção múltipla
    expect(within(detalhe).queryByRole("checkbox")).toBeNull();
    expect(within(detalhe).getByText(/Nenhum integrante ainda/)).toBeTruthy();
    fireEvent.click(within(detalhe).getByRole("button", { name: "Adicionar" }));
    const seletor = await screen.findByRole("dialog", { name: "Adicionar a Daggerford" });
    fireEvent.change(within(seletor).getByLabelText("Buscar NPC"), { target: { value: "ai" } });
    expect(within(seletor).getAllByRole("checkbox")).toHaveLength(1);   // só Dain
    fireEvent.change(within(seletor).getByLabelText("Buscar NPC"), { target: { value: "" } });
    for (const n of ["Dain", "Eira"]) fireEvent.click(within(seletor).getByRole("checkbox", { name: new RegExp("^" + n) }));
    fireEvent.click(within(seletor).getByRole("button", { name: "Adicionar (2)" }));
    const lista = await within(detalhe).findByRole("list", { name: "Integrantes de Daggerford" });
    expect(within(lista).getAllByRole("listitem")).toHaveLength(2);
    // remover um integrante é só rascunho até salvar; adicionar de novo
    fireEvent.click(within(lista).getByRole("button", { name: "Remover Eira do grupo" }));
    expect(within(lista).getAllByRole("listitem")).toHaveLength(1);
    fireEvent.click(within(detalhe).getByRole("button", { name: "Adicionar" }));
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Adicionar a Daggerford" })).getByRole("checkbox", { name: /^Eira/ }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Adicionar a Daggerford" })).getByRole("button", { name: "Adicionar (1)" }));
    // visibilidade e nome
    fireEvent.change(within(detalhe).getByLabelText("Visibilidade"), { target: { value: "jogadores" } });
    fireEvent.change(within(detalhe).getByLabelText("Nome do grupo"), { target: { value: "Daggerford e arredores" } });
    // nome repetido é recusado
    fireEvent.click(within(janela).getByRole("button", { name: "Novo grupo" }));
    fireEvent.change(within(janela).getByLabelText("Nome do novo grupo"), { target: { value: "daggerford" } });
    fireEvent.click(within(janela).getByRole("button", { name: "Criar grupo" }));
    await within(janela).findByText("Já existe um grupo com este nome.");
    expect(JSON.parse(localStorage.getItem("demo:codex:v2:grupos")!)[0]).toMatchObject({ name: "Daggerford", members: [] });   // nada gravado antes de Salvar
    fireEvent.click(within(janela).getByRole("button", { name: /^Salvar/ }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Gerenciar grupos" })).toBeNull());
    expect(JSON.parse(localStorage.getItem("demo:codex:v2:grupos")!)[0]).toMatchObject({ name: "Daggerford e arredores", visibility: "jogadores" });
    expect(JSON.parse(localStorage.getItem("demo:codex:v2:grupos")!)[0].members).toHaveLength(2);

    // a lateral: pasta com quantidade; a seta só expande; o nome seleciona; "Sem grupo" não repete os integrantes
    const lateral = (await screen.findAllByRole("button", { name: /^Daggerford e arredores/ }))[0];
    expect(within(lateral).getByLabelText("2 integrantes")).toBeTruthy();
    // o grupo recém-criado já fica aberto e selecionado; a seta só recolhe e expande, sem trocar a página
    expect(screen.getByRole("button", { name: "No grupo Daggerford e arredores: Dain" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Recolher Daggerford e arredores" }));
    expect(screen.queryByRole("button", { name: /^No grupo Daggerford e arredores: Dain/ })).toBeNull();
    expect(screen.getByRole("heading", { name: "Daggerford e arredores", level: 1 })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Expandir Daggerford e arredores" }));
    expect(screen.getByRole("button", { name: "No grupo Daggerford e arredores: Dain" })).toBeTruthy();
    expect(JSON.parse(localStorage.getItem(`compendio:secoes-abertas:v1:${me.id}:ca:personagens`)!)).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Sem grupo/ })).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Todos os personagens" })[0]);
    await screen.findByRole("heading", { name: "Personagens", level: 1 });
    expect(screen.getAllByRole("button", { name: "Todos os personagens" })[0].getAttribute("aria-current")).toBe("true");

    // clicar no nome seleciona: título da página e só os integrantes; a lateral segue completa; só um destaque
    fireEvent.click(lateral);
    await screen.findByRole("heading", { name: "Daggerford e arredores", level: 1 });
    await waitFor(() => expect(screen.queryAllByRole("button", { name: /^Brann/ }).filter(b => !b.getAttribute("aria-label")?.startsWith("Na lista")).length).toBe(0));
    expect(screen.queryByRole("button", { name: "Mostrar todos" })).toBeNull();
    expect(screen.getAllByRole("button", { name: "Todos os personagens" })[0].getAttribute("aria-current")).toBeNull();
    expect(lateral.getAttribute("aria-current")).toBe("true");
    expect(screen.getByRole("button", { name: /^Sem grupo/ })).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Todos os personagens" })[0]);
    await screen.findByRole("heading", { name: "Personagens", level: 1 });
    await screen.findAllByRole("button", { name: /^Brann/ });

    // excluir o grupo não exclui integrantes
    fireEvent.click(screen.getByRole("button", { name: "Ações de Daggerford e arredores" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Excluir grupo" }));
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Excluir grupo" })).getByRole("button", { name: "Excluir grupo" }));
    await waitFor(() => expect(localStorage.getItem("demo:codex:v2:grupos")).toBe("[]"));
    expect((await codex.list("ca")).filter(e => e.category === "npc").length).toBe(3);
  }, 60000);
});

describe("grupos de NPCs: pelo menu do NPC e pelo menu da lateral", () => {
  it("Adicionar a grupos cria o grupo já com o NPC (sem nenhum grupo antes), fica antes de Excluir; o botão direito da lateral abre o menu", async () => {
    const codex = codexDemo(true, "ca");
    for (const t of ["Dain", "Brann"]) await codex.save("ca", null, 0, { ...base, title: t });
    await renderApp({ codex, registros: registrosEmMemoria("mestre"), api: { list: async () => ({ ok: true, data: [membership] }) } as unknown as CampaignApi });
    fireEvent.click(within(screen.getByRole("navigation", { name: "Menu principal" })).getByRole("button", { name: "Personagens" }));
    await screen.findByRole("region", { name: "NPCs" }, { timeout: 4000 });

    const menu = within(await screen.findByRole("region", { name: "Personagens da campanha" }));
    fireEvent.click(menu.getByRole("button", { name: "Ações de Dain" }));
    const itens = within(await screen.findByRole("menu", { name: "Ações de Dain" })).getAllByRole("menuitem").map(i => i.textContent!.trim());
    expect(itens.indexOf("Adicionar a grupos…")).toBeGreaterThanOrEqual(0);
    if (itens.includes("Excluir")) expect(itens.indexOf("Adicionar a grupos…")).toBeLessThan(itens.indexOf("Excluir"));
    fireEvent.click(screen.getByRole("menuitem", { name: "Adicionar a grupos…" }));
    const janela = await screen.findByRole("dialog", { name: "Adicionar Dain a grupos" });
    expect(within(janela).queryByRole("list", { name: "Grupos disponíveis" })).toBeNull();
    fireEvent.click(within(janela).getByRole("button", { name: "Criar novo grupo" }));
    fireEvent.change(within(janela).getByLabelText("Nome do novo grupo"), { target: { value: "Taverna" } });
    fireEvent.change(within(janela).getByLabelText("Visibilidade do novo grupo"), { target: { value: "jogadores" } });
    fireEvent.click(within(janela).getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(JSON.parse(localStorage.getItem("demo:codex:v2:grupos")!)).toHaveLength(1));
    const g = JSON.parse(localStorage.getItem("demo:codex:v2:grupos")!)[0];
    expect(g).toMatchObject({ name: "Taverna", visibility: "jogadores" }); expect(g.members).toHaveLength(1);
    // a lateral atualiza na hora
    fireEvent.click(await screen.findByRole("button", { name: "Expandir Taverna" }, { timeout: 4000 }));
    expect(await screen.findByRole("button", { name: "No grupo Taverna: Dain" })).toBeTruthy();

    // botão direito no cabeçalho: menu, não janela
    fireEvent.contextMenu(screen.getByRole("heading", { name: "Grupos de NPCs" }));
    const ctx = await screen.findByRole("menu", { name: "Ações de Grupos de NPCs" });
    expect(within(ctx).getAllByRole("menuitem").map(i => i.textContent!.trim())).toEqual(["Novo grupo", "Gerenciar grupos", "Expandir todos", "Recolher todos"]);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(within(ctx).getByRole("menuitem", { name: "Recolher todos" }));
    expect(screen.queryByRole("button", { name: "No grupo Taverna: Dain" })).toBeNull();
    fireEvent.contextMenu(screen.getByRole("heading", { name: "Grupos de NPCs" }));
    fireEvent.click(within(await screen.findByRole("menu", { name: "Ações de Grupos de NPCs" })).getByRole("menuitem", { name: "Expandir todos" }));
    expect(await screen.findByRole("button", { name: "No grupo Taverna: Dain" })).toBeTruthy();
    fireEvent.contextMenu(screen.getByRole("heading", { name: "Grupos de NPCs" }));
    fireEvent.click(within(await screen.findByRole("menu", { name: "Ações de Grupos de NPCs" })).getByRole("menuitem", { name: "Gerenciar grupos" }));
    expect(await screen.findByRole("dialog", { name: "Gerenciar grupos" })).toBeTruthy();
  }, 60000);
});

describe("grupos de NPCs: o que o jogador recebe", () => {
  it("só grupos liberados e só os NPCs que ele conhece; a prévia do mestre mostra o mesmo", async () => {
    const mestre = codexDemo(true, "ca");
    const [dain, brann, eira] = [await mestre.save("ca", null, 0, { ...base, title: "Dain" }), await mestre.save("ca", null, 0, { ...base, title: "Brann" }), await mestre.save("ca", null, 0, { ...base, title: "Eira" })];
    const dados = JSON.parse(localStorage.getItem("demo:codex:v2")!) as { id: string; visible: boolean; revealed: string[] }[];
    for (const e of dados) if (e.id !== brann) { e.visible = true; e.revealed = ["name"]; }
    localStorage.setItem("demo:codex:v2", JSON.stringify(dados));
    const aberto = await mestre.salvarGrupoDeNpcs!("ca", null, "Próxima sessão", "jogadores"), privado = await mestre.salvarGrupoDeNpcs!("ca", null, "Vilões", "mestre");
    await mestre.integrantesDoGrupo!("ca", aberto, [dain, brann]); await mestre.integrantesDoGrupo!("ca", privado, [eira]);
    expect((await mestre.gruposDeNpcs!("ca"))!.map(g => g.name)).toEqual(["Próxima sessão", "Vilões"]);

    const jogador = codexDemo(false, "ca");
    const vistos = await jogador.gruposDeNpcs!("ca");
    expect(vistos).toEqual([{ id: aberto, name: "Próxima sessão", visibility: "jogadores", members: [dain] }]);
    await expect(jogador.salvarGrupoDeNpcs!("ca", null, "X", "jogadores")).rejects.toThrow();
    expect((await apiDePrevia(mestre).gruposDeNpcs!("ca"))).toEqual(vistos);
    await expect(apiDePrevia(mestre).excluirGrupoDeNpcs!("ca", aberto)).rejects.toThrow(/somente leitura/);
    await mestre.ordenarGruposDeNpcs!("ca", [privado, aberto]);
    expect((await mestre.gruposDeNpcs!("ca"))!.map(g => g.name)).toEqual(["Vilões", "Próxima sessão"]);
    await mestre.excluirGrupoDeNpcs!("ca", aberto);
    expect((await mestre.list("ca")).length).toBe(3);   // os NPCs ficam
  });
});

describe("fixados no servidor", () => {
  const chave = (s: string) => `compendio:fixados:v1:u9:ca:${s}`;
  const falso = (guardado: Record<string, string[]> | null) => {
    const gravados: [string, string[]][] = [];
    return { gravados, api: { fixadosListar: async () => guardado, fixadosGravar: async (_c: string, s: string, ids: string[]) => { gravados.push([s, ids]); } } as unknown as CodexApi };
  };
  it("a primeira vez sobe as preferências locais sem perdê-las; seções já gravadas no servidor prevalecem", async () => {
    localStorage.setItem(chave("locais"), JSON.stringify(["a", "b"])); localStorage.setItem(chave("personagens"), JSON.stringify(["x"]));
    const { api, gravados } = falso({ personagens: ["y", "x"] });
    expect(await sincronizarFixados(api, "u9", "ca")).toBe(true);
    expect(gravados).toEqual([["locais", ["a", "b"]]]);
    expect(JSON.parse(localStorage.getItem(chave("personagens"))!)).toEqual(["y", "x"]);
    expect(JSON.parse(localStorage.getItem(chave("locais"))!)).toEqual(["a", "b"]);
  });
  it("seções novas: na primeira vez os fixados locais se juntam aos do servidor sem repetir; depois o servidor manda", async () => {
    localStorage.removeItem("compendio:fixados:v1:sync:u9:ca:itens");
    localStorage.setItem(chave("itens"), JSON.stringify(["escudo", "adaga"])); window.dispatchEvent(new StorageEvent("storage", { key: chave("itens") }));
    const { api, gravados } = falso({ itens: ["adaga", "arco"] });
    await sincronizarFixados(api, "u9", "ca");
    expect(JSON.parse(localStorage.getItem(chave("itens"))!)).toEqual(["adaga", "arco", "escudo"]);
    expect(gravados).toContainEqual(["itens", ["adaga", "arco", "escudo"]]);
    await sincronizarFixados(falso({ itens: ["arco"] }).api, "u9", "ca");
    expect(JSON.parse(localStorage.getItem(chave("itens"))!)).toEqual(["arco"]);
  });
  it("sem a migração (servidor devolve nulo) nada muda e nada é enviado; uma lista vazia no servidor também vale", async () => {
    localStorage.setItem(chave("locais"), JSON.stringify(["a"]));
    const semMigracao = falso(null);
    expect(await sincronizarFixados(semMigracao.api, "u9", "ca")).toBe(false);
    expect(semMigracao.gravados).toEqual([]);
    expect(JSON.parse(localStorage.getItem(chave("locais"))!)).toEqual(["a"]);
    const vazio = falso({ locais: [] });
    await sincronizarFixados(vazio.api, "u9", "ca");   // primeira vez neste aparelho: o que já estava aqui não se perde
    expect(JSON.parse(localStorage.getItem(chave("locais"))!)).toEqual(["a"]);
    await sincronizarFixados(vazio.api, "u9", "ca");   // depois, o servidor manda (lista vazia vale)
    expect(JSON.parse(localStorage.getItem(chave("locais"))!)).toEqual([]);
    expect(await sincronizarFixados(falso({}).api, "anon", "ca")).toBe(false);
  });
});
