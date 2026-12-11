// @vitest-environment jsdom
// Um registro nunca tem página isolada: o vínculo troca a página da própria aba, com o explorador da categoria do destino.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderApp, me, memoryStorage, abrirListaDePersonagens } from "../testUtils";
import { activeKey } from "../CampaignsContext";
import type { CampaignApi } from "../campaigns";
import { codexDemo } from "../dev/codexDemo";
import { registrosEmMemoria } from "../registrosMemoria";

beforeEach(() => {
  vi.stubGlobal("localStorage", memoryStorage()); vi.stubGlobal("sessionStorage", memoryStorage());
  localStorage.setItem(activeKey(me.id), "ca");
  window.history.pushState({}, "", "/");
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 1000, bottom: 800, width: 1000, height: 800, toJSON() {} } as DOMRect);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const base = { systemId: "dnd5e-2014", description: [], secret: "", framing: { zoom: 1, x: 50, y: 50 }, registered: true };

describe("navegação entre registros", () => {
  it("o vínculo troca a página da própria aba, sem janela, e Voltar devolve a origem", async () => {
    const codex = codexDemo(true, "ca");
    const npc = await codex.save("ca", null, 0, { ...base, category: "npc", title: "Dain", fields: {} });
    const cidade = await codex.save("ca", null, 0, { ...base, category: "location", title: "Daggerford", fields: {} });
    await codex.link("ca", npc, cidade, { kind: "residence", label: "Residência", inverse: "Residentes" });
    await renderApp({ codex, registros: registrosEmMemoria("mestre"), api: { list: async () => ({ ok: true, data: [{ role: "mestre", campaign: { id: "ca", name: "Mesa", description: "", created_at: "" } }] }) } as unknown as CampaignApi });
    await abrirListaDePersonagens();
    fireEvent.click((await screen.findAllByRole("button", { name: /Dain/ }, { timeout: 4000 }))[0]!);
    fireEvent.click((await screen.findAllByRole("button", { name: /Daggerford/ }))[0]!);
    expect(await screen.findByRole("complementary", { name: "Lista de locais" })).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: "Consulta do Compêndio" })).toBeNull();
    const arvore = await screen.findByRole("tree", { name: "Árvore de locais" });
    await waitFor(() => expect(within(arvore).getByRole("treeitem", { selected: true }).textContent).toContain("Daggerford"));
    expect(screen.getAllByRole("tab", { name: /Daggerford/ }).length).toBeGreaterThan(0);   // o título da aba acompanha
    fireEvent.click(screen.getByRole("button", { name: "Voltar na aba" }));
    await waitFor(() => expect(screen.queryByRole("complementary", { name: "Lista de locais" })).toBeNull());
    expect(await screen.findByRole("complementary", { name: "Lista de personagens" })).toBeTruthy();
  }, 30000);
});
