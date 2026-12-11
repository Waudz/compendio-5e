// @vitest-environment jsdom
// Filtro de Local em Personagens: vale o vínculo com o local ou com o que fica dentro dele, uma vez por personagem.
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

describe("filtro de Local em Personagens", () => {
  it("inclui os vínculos do que fica dentro do local, diz o motivo e limpa", async () => {
    const codex = codexDemo(true, "ca");
    const criar = (category: "npc" | "location", title: string) => codex.save("ca", null, 0, { ...base, category, title, fields: {} });
    const cidade = await criar("location", "Daggerford"), taverna = await criar("location", "Barril Partido"), vila = await criar("location", "Julkuon");
    const dain = await criar("npc", "Dain"), mira = await criar("npc", "Mira"), olaf = await criar("npc", "Olaf");
    await codex.link("ca", taverna, cidade, { kind: "located", label: "Local superior", inverse: "Contém" });
    await codex.link("ca", dain, cidade, { kind: "originates", label: "Nasceu em", inverse: "Natural do local" });
    await codex.link("ca", dain, taverna, { kind: "works", label: "Trabalha em", inverse: "Funcionário" });
    await codex.link("ca", mira, taverna, { kind: "owner", label: "Proprietário de", inverse: "Proprietário" });
    await codex.link("ca", olaf, vila, { kind: "resident", label: "Reside em", inverse: "Habitante" });
    await renderApp({ codex, registros: registrosEmMemoria("mestre"), api: { list: async () => ({ ok: true, data: [{ role: "mestre", campaign: { id: "ca", name: "Mesa", description: "", created_at: "" } }] }) } as unknown as CampaignApi });
    await abrirListaDePersonagens();
    const lista = () => within(screen.getByRole("region", { name: "Personagens da campanha" }));
    await screen.findByRole("region", { name: "Personagens da campanha" }, { timeout: 8000 });
    await waitFor(() => expect(lista().getByRole("button", { name: /^Olaf/ })).toBeTruthy(), { timeout: 8000 });

    fireEvent.click(screen.getByRole("button", { name: "Filtros" }));
    fireEvent.click(screen.getByRole("button", { name: "Filtrar por local: todos" }));
    const janela = within(screen.getByRole("dialog", { name: "Filtrar por local" }));
    fireEvent.change(janela.getByLabelText("Buscar local"), { target: { value: "dagger" } });
    expect(janela.queryByRole("button", { name: "Julkuon" })).toBeNull();
    fireEvent.click(janela.getByRole("button", { name: "Daggerford" }));

    await waitFor(() => expect(lista().queryByRole("button", { name: /^Olaf/ })).toBeNull());
    const doDain = await waitFor(() => lista().getAllByRole("button", { name: /^Dain/ }));
    expect(doDain).toHaveLength(1);
    expect(lista().getByText(/Nasceu em: Daggerford.*Trabalha em: Barril Partido/)).toBeTruthy();
    expect(lista().getByText(/Proprietário de: Barril Partido/)).toBeTruthy();

    // o local escolhido vira um chip removível sob a barra e o botão Filtros conta os filtros ativos
    expect(screen.getByRole("button", { name: "Filtros (1 ativos)" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Remover filtro Local: Daggerford" }));
    expect(await lista().findByRole("button", { name: /^Olaf/ })).toBeTruthy();
  }, 30000);
});
