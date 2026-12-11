// @vitest-environment jsdom
// Sub-região na hierarquia dos locais e fixados (Locais, NPCs e Organizações) por usuário e campanha.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderApp, me, memoryStorage } from "../testUtils";
import { activeKey } from "../CampaignsContext";
import type { CampaignApi, Membership } from "../campaigns";
import { codexDemo } from "../dev/codexDemo";
import { registrosEmMemoria } from "../registrosMemoria";
import { TIPOS_LOCAL, iconeDoLocal } from "./campos";
import { podeConterLocal } from "./relacoes";

beforeEach(() => {
  vi.stubGlobal("localStorage", memoryStorage()); vi.stubGlobal("sessionStorage", memoryStorage());
  localStorage.setItem(activeKey(me.id), "ca");
  window.history.pushState({}, "", "/");
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 1000, bottom: 800, width: 1000, height: 800, toJSON() {} } as DOMRect);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("Sub-região", () => {
  it("entra entre a região e os locais naturais: cabe em região e em outra sub-região, nunca contém uma região", () => {
    expect(TIPOS_LOCAL).toContain("Sub-região");
    expect(podeConterLocal("Região", "Sub-região")).toBe(true);
    expect(podeConterLocal("Sub-região", "Sub-região")).toBe(true);
    expect(podeConterLocal("Sub-região", "Região")).toBe(false);
    expect(podeConterLocal("Continente", "Sub-região")).toBe(true);
    expect(podeConterLocal("Sub-região", "Cidade")).toBe(true);
    expect(podeConterLocal("Cidade", "Sub-região")).toBe(false);
  });
  it("tem ícone próprio, diferente do de região", () => {
    expect(iconeDoLocal("Sub-região")).not.toBe(iconeDoLocal("Região"));
    expect(iconeDoLocal("Sub-região")).not.toBe(iconeDoLocal("Outro"));
  });
});

const base = { systemId: "dnd5e-2014", description: [], secret: "", framing: { zoom: 1, x: 50, y: 50 }, registered: true };
const membership: Membership = { role: "mestre", campaign: { id: "ca", name: "Mesa", description: "", created_at: "" } as never };
async function abrirLocais() {
  const codex = codexDemo(true, "ca");
  const local = (title: string, type: string) => codex.save("ca", null, 0, { ...base, category: "location", title, fields: { type } });
  const costa = await local("Costa da Espada", "Região"), vale = await local("Vale do Delimbiyr", "Sub-região"), julkoun = await local("Julkoun", "Vila"), mirabar = await local("Mirabar", "Cidade");
  await codex.link("ca", vale, costa, { kind: "located", label: "Local superior", inverse: "Contém" });
  await codex.link("ca", julkoun, vale, { kind: "located", label: "Local superior", inverse: "Contém" });
  await codex.link("ca", mirabar, costa, { kind: "located", label: "Local superior", inverse: "Contém" });
  await renderApp({ codex, registros: registrosEmMemoria("mestre"), api: { list: async () => ({ ok: true, data: [membership] }) } as unknown as CampaignApi });
  fireEvent.click(within(screen.getByRole("navigation", { name: "Menu principal" })).getByRole("button", { name: "Pesquisar" })); fireEvent.click(await screen.findByRole("button", { name: "Ver o Compêndio completo" }));
  await screen.findByRole("heading", { name: "Compêndio" });
  fireEvent.click(screen.getByRole("button", { name: /^Locais / }));
  await screen.findByRole("tree", { name: "Árvore de locais" });
  return codex;
}
const chaves = () => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!).filter(k => k.includes("fixados:v1:"));
const acao = async (nome: string, item: string | RegExp) => {
  fireEvent.click(await screen.findByRole("button", { name: `Ações de ${nome}` }));
  fireEvent.click(await screen.findByRole("menuitem", { name: item }));
};

describe("Locais fixados", () => {
  it("fixa e desafixa pelo menu: sobe para Fixados, não repete na lista, fica na lateral e na árvore, e some quando não há nenhum", async () => {
    await abrirLocais();
    // filtro e ícone da categoria
    await screen.findByRole("button", { name: /^Filtros/ }); fireEvent.click(screen.getByRole("button", { name: /^Filtros/ }));
    const filtro = screen.getByLabelText("Filtrar por tipo") as HTMLSelectElement;
    expect([...filtro.options].map(o => o.value)).toContain("Sub-região");
    expect(screen.queryByRole("region", { name: "Fixados" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Locais fixados" })).toBeNull();

    await acao("Julkoun", "Fixar local");
    const fixados = await screen.findByRole("region", { name: "Fixados" });
    expect(within(fixados).getByRole("button", { name: /^Julkoun/ })).toBeTruthy();
    const resto = screen.getByRole("list", { name: "Resultados do Compêndio" });
    expect(within(resto).queryByRole("button", { name: /^Julkoun/ })).toBeNull();
    expect(within(resto).getByRole("button", { name: /^Mirabar/ })).toBeTruthy();
    const lateral = screen.getByRole("region", { name: "Locais fixados" });
    expect(within(lateral).getByRole("button", { name: "Fixado: Julkoun" })).toBeTruthy();
    expect(within(fixados).getAllByRole("img", { name: "Fixado" }).length).toBe(1);
    expect(chaves().some(k => k.endsWith(":locais"))).toBe(true);

    // vários, na ordem em que foram fixados, e reordenáveis
    await acao("Mirabar", "Fixar local");
    await waitFor(() => expect(within(screen.getByRole("region", { name: "Locais fixados" })).getAllByRole("button", { name: /^Fixado:/ }).map(b => b.textContent)).toEqual(["Julkoun", "Mirabar"]));
    fireEvent.click(within(screen.getByRole("region", { name: "Locais fixados" })).getByRole("button", { name: "Mover Mirabar para cima" }));
    await waitFor(() => expect(within(screen.getByRole("region", { name: "Locais fixados" })).getAllByRole("button", { name: /^Fixado:/ }).map(b => b.textContent)).toEqual(["Mirabar", "Julkoun"]));
    expect(within(screen.getByRole("region", { name: "Fixados" })).getAllByRole("listitem").length).toBeGreaterThanOrEqual(2);

    // o local fixado abre o mesmo registro da árvore
    fireEvent.click(within(screen.getByRole("region", { name: "Locais fixados" })).getByRole("button", { name: "Fixado: Julkoun" }));
    const caminho = within(await screen.findByRole("navigation", { name: "Caminho dos locais" }));
    expect(caminho.getAllByRole("button").map(b => b.textContent)).toEqual(["Locais", "Costa da Espada", "Vale do Delimbiyr", "Julkoun"]);
    fireEvent.click(caminho.getByRole("button", { name: "Locais" }));

    await acao("Mirabar", "Desafixar local"); await acao("Julkoun", "Desafixar local");
    await waitFor(() => expect(screen.queryByRole("region", { name: "Locais fixados" })).toBeNull());
    expect(screen.queryByRole("region", { name: "Fixados" })).toBeNull();
    expect(within(screen.getByRole("list", { name: "Resultados do Compêndio" })).getByRole("button", { name: /^Julkoun/ })).toBeTruthy();
  }, 40000);

  it("a preferência é de cada usuário e campanha: outro usuário não vê os fixados", async () => {
    await abrirLocais();
    await acao("Julkoun", "Fixar local");
    await screen.findByRole("region", { name: "Fixados" });
    const guardadas = chaves();
    expect(guardadas.length).toBe(1);
    expect(guardadas[0]).toContain(`:${me.id}:ca:locais`);
  }, 30000);
});

describe("NPCs e organizações fixados", () => {
  async function abrir(botao: string) {
    const codex = codexDemo(true, "ca");
    for (const [categoria, titulo] of [["npc", "Dain"], ["npc", "Brann"], ["npc", "Eira"], ["organization", "Guilda"], ["organization", "Ordem"]] as const) await codex.save("ca", null, 0, { ...base, category: categoria, title: titulo, fields: {} });
    await renderApp({ codex, registros: registrosEmMemoria("mestre"), api: { list: async () => ({ ok: true, data: [membership] }) } as unknown as CampaignApi });
    fireEvent.click(within(screen.getByRole("navigation", { name: "Menu principal" })).getByRole("button", { name: botao }));
    await screen.findByRole("heading", { name: botao === "Personagens" ? /Personagens/ : /Organizações/ });
  }
  it("NPCs: com fixados a ordem é NPCs fixados e Demais NPCs, sem repetir; sem fixados fica só NPCs", async () => {
    await abrir("Personagens");
    await screen.findByRole("region", { name: "NPCs" }, { timeout: 4000 });
    expect(screen.queryByRole("region", { name: "NPCs fixados" })).toBeNull();
    await acao("Eira", "Fixar NPC");
    const fixos = await screen.findByRole("region", { name: "NPCs fixados" });
    expect(within(fixos).getAllByRole("button", { name: /^Eira/ }).length).toBe(1);
    const demais = screen.getByRole("region", { name: "Demais NPCs" });
    expect(within(demais).queryByRole("button", { name: /^Eira/ })).toBeNull();
    expect(within(demais).getByRole("button", { name: /^Dain/ })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "NPCs" })).toBeNull();
    expect(fixos.compareDocumentPosition(demais) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(chaves().some(k => k.endsWith(":personagens"))).toBe(true);
    await acao("Eira", "Desafixar NPC");
    await screen.findByRole("region", { name: "NPCs" });
    expect(screen.queryByRole("region", { name: "Demais NPCs" })).toBeNull();
  }, 40000);
  it("Organizações: fixar sobe para a seção Fixados e não repete na lista principal", async () => {
    await abrir("Organizações");
    await acao("Ordem", "Fixar organização");
    const fixados = await screen.findByRole("region", { name: "Fixados" });
    expect(within(fixados).getByRole("button", { name: /^Ordem/ })).toBeTruthy();
    expect(within(screen.getByRole("list", { name: "Resultados do Compêndio" })).queryByRole("button", { name: /^Ordem/ })).toBeNull();
    expect(chaves().some(k => k.endsWith(":organizacoes"))).toBe(true);
  }, 40000);
});
