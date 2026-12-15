// @vitest-environment jsdom
// "Escolher o que os jogadores veem (salva antes)": depois de gravar não sobra nada pendente, e tudo persiste.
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

describe("conhecimento a partir do cadastro", () => {
  it("cria o NPC, libera o conhecimento e não pergunta sobre alterações não salvas", async () => {
    const codex = codexDemo(true, "ca");
    await renderApp({ codex, registros: registrosEmMemoria("mestre"), api: { list: async () => ({ ok: true, data: [{ role: "mestre", campaign: { id: "ca", name: "Mesa", description: "", created_at: "" } }] }) } as unknown as CampaignApi });
    await abrirListaDePersonagens();
    fireEvent.click(await screen.findByRole("button", { name: "Criar" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Criar NPC" }));
    const editor = within(await screen.findByRole("dialog"));
    fireEvent.change(editor.getByRole("textbox", { name: "Nome" }), { target: { value: "Goro" } });
    fireEvent.click(editor.getByRole("button", { name: "Mais campos" }));
    fireEvent.change(editor.getByLabelText("Ocupação"), { target: { value: "Alquimista" } });
    fireEvent.click(editor.getByRole("button", { name: /Escolher o que os jogadores veem/ }));
    const janela = within(await screen.findByRole("dialog", { name: "Gerenciar conhecimento" }));
    fireEvent.click(janela.getByRole("radio", { name: "Conhecido" }));
    fireEvent.click(janela.getByRole("button", { name: "Salvar conhecimento" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Gerenciar conhecimento" })).toBeNull());
    expect(screen.queryByRole("alertdialog", { name: "Alterações não salvas" })).toBeNull();
    const salvo = (await codex.list("ca")).find(e => e.title === "Goro")!;
    expect(salvo.fields?.occupation).toBe("Alquimista");
    expect(salvo.visible).toBe(true);
    expect(salvo.revealed).toEqual(expect.arrayContaining(["name", "occupation"]));
  }, 30000);
});
