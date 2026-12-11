// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CampaignApi, Membership } from "./campaigns";
import { codexDemo } from "./dev/codexDemo";
import { registrosEmMemoria } from "./registrosMemoria";
import { me, memoryStorage, renderApp } from "./testUtils";
import { activeKey } from "./CampaignsContext";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal("localStorage", memoryStorage()); vi.stubGlobal("sessionStorage", memoryStorage());
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(() => ({ x: 0, y: 0, left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600, toJSON() {} }) as DOMRect);
  window.history.pushState({}, "", "/"); localStorage.setItem(activeKey(me.id), "ca");
});

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
const membership: Membership = { role: "mestre", campaign: { id: "ca", name: "Mesa", description: "", created_at: "" } };

describe("Diário: documentos vinculados", () => {
  it("vincula pela janela, mostra a seção compacta e desvincula sem apagar o documento", { timeout: 30000 }, async () => {
    const codex = codexDemo(true, "ca"), registros = registrosEmMemoria("mestre", "u1", [{ id: "d1", kind: "diary", campaignId: "ca", ownerId: "u1", title: "Sessão um", visibility: "private", meta: {}, version: 1, createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z", content: [{ type: "paragraph", content: [{ type: "text", text: "Chegamos.", styles: {} }] }] }]);
    await codex.save("ca", null, 0, { category: "discovery", systemId: "dnd5e-2014", title: "Pegadas", fields: { type: "Pista" } });
    await renderApp({ codex, registros, api: { list: async () => ({ ok: true, data: [membership] }) } as CampaignApi });
    const menu = within(await screen.findByRole("navigation", { name: "Menu principal" }));
    fireEvent.click(await menu.findByRole("button", { name: "Diário" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Sessão um/ }, { timeout: 15000 }));
    expect(await screen.findByRole("region", { name: "Entrada do Diário" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Documentos vinculados" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ações do registro" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Vincular documentos" }));
    const janela = within(await screen.findByRole("dialog", { name: "Vincular documentos" }));
    fireEvent.click(await janela.findByRole("checkbox", { name: "Pegadas" }));
    expect(janela.getByText("1 selecionado")).toBeTruthy();
    fireEvent.click(janela.getByRole("button", { name: "Vincular documentos" }));
    const secao = within(await screen.findByRole("region", { name: "Documentos vinculados" }));
    expect(secao.getByRole("button", { name: "Pegadas" })).toBeTruthy();
    fireEvent.click(secao.getByRole("button", { name: "Ações de Pegadas" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Desvincular" }));
    await waitFor(() => expect(screen.queryByRole("region", { name: "Documentos vinculados" })).toBeNull());
    expect((await codex.list("ca")).map(d => d.title)).toEqual(["Pegadas"]);
  });
});
