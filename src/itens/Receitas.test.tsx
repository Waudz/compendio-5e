// @vitest-environment jsdom
/** Receitas: o mestre cadastra, confere os ingredientes do personagem e fabrica; o servidor (0103) faz o gasto, testado no banco local. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const fabricar = vi.fn(async (..._a: unknown[]) => undefined);
let inventario: { itemId: string; quantity: number; equipped?: boolean }[] = [];
const alvos = { personagens: [{ id: "ana", nome: "Ana" }, { id: "caio", nome: "Caio" }], carregando: false };
const apiDoTeste = { fabricacao: async () => true, fabricar, guardador: async () => ({ items: inventario, coins: {} }) };
vi.mock("../compendio/conhecimento", async original => ({ ...(await original<typeof import("../compendio/conhecimento")>()), useCodexApi: () => apiDoTeste, avisarConhecimento: () => undefined }));
vi.mock("../compendio/lootDeDescobertas", async original => ({ ...(await original<typeof import("../compendio/lootDeDescobertas")>()), useAlvosDeLoot: () => alvos }));
vi.mock("../CampaignsContext", async original => ({ ...(await original<typeof import("../CampaignsContext")>()), useCampaigns: () => ({ active: { campaign: { id: "c" }, role: "mestre" } }) }));
vi.mock("../CombateCompartilhado", async original => ({ ...(await original<typeof import("../CombateCompartilhado")>()), useEscopo: () => ({ userId: "u", campaignId: "c", campanha: "Mesa", podeGerenciar: true }) }));
let gravado: unknown = { r1: { id: "r1", nome: "Tocha dupla", produto: { itemId: "torch", nome: "Tocha", quantidade: 2 }, ingredientes: [{ itemId: "rope-hempen", nome: "Corda", quantidade: 2 }, { itemId: "ingrediente-cera", nome: "Cera", quantidade: 1 }], pericia: "Ferramentas de artesão", cd: 10 } };
const nuvemDoTeste = { combate: {}, encontros: {}, receitas: {
  carregar: async () => ({ ok: true, data: { valor: gravado, versao: 1 } }), salvar: async (_c: string, v: unknown) => { gravado = v; return { ok: true, data: { valor: v, versao: 2 } }; } } };
vi.mock("../nuvem", async original => ({ ...(await original<typeof import("../nuvem")>()), useNuvem: () => nuvemDoTeste }));
vi.mock("../catalogue/campanha", async original => ({ ...(await original<typeof import("../catalogue/campanha")>()), useVersaoCatalogo: () => 0 }));

import { BotaoReceitas } from "./Receitas";
afterEach(() => { cleanup(); fabricar.mockClear(); });

async function abrir() {
  render(<BotaoReceitas/>);
  fireEvent.click(await screen.findByRole("button", { name: "Receitas" }));
  return screen.findByRole("list", { name: "Receitas da campanha" });
}

describe("receitas na tela", () => {
  it("lista a receita com produto, ingredientes e teste", async () => {
    const lista = await abrir();
    expect(within(lista).getByText("Tocha dupla")).toBeTruthy();
    expect(within(lista).getByText("Produz 2× Tocha")).toBeTruthy();
    expect(within(lista).getByText("Ingredientes: 2× Corda, 1× Cera")).toBeTruthy();
    expect(within(lista).getByText("Ferramentas de artesão · CD 10")).toBeTruthy();
  });
  it("só habilita Fabricar com todos os ingredientes e envia a quantidade certa", async () => {
    inventario = [{ itemId: "rope-hempen", quantity: 3 }, { itemId: "ingrediente-cera", quantity: 1, equipped: true }];
    await abrir();
    fireEvent.click(screen.getByRole("button", { name: "Fabricar" }));
    const janela = within(await screen.findByRole("dialog", { name: "Fabricar: Tocha dupla" }));
    const confirmar = janela.getByRole("button", { name: "Fabricar" }) as HTMLButtonElement;
    expect(confirmar.disabled).toBe(true);
    fireEvent.change(janela.getByRole("combobox", { name: "Quem fabrica" }), { target: { value: "ana" } });
    expect(await janela.findByText("3 de 2")).toBeTruthy();
    expect(janela.getByText("0 de 1 — falta")).toBeTruthy();   // equipado não conta
    expect(confirmar.disabled).toBe(true);
    inventario = [{ itemId: "rope-hempen", quantity: 5 }, { itemId: "ingrediente-cera", quantity: 3 }];
    fireEvent.change(janela.getByRole("combobox", { name: "Quem fabrica" }), { target: { value: "caio" } });
    await waitFor(() => expect((janela.getByRole("button", { name: "Fabricar" }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(janela.getByRole("button", { name: "Aumentar: Quantas vezes fabricar" }));
    fireEvent.click(janela.getByRole("button", { name: "Fabricar" }));
    await waitFor(() => expect(fabricar).toHaveBeenCalledTimes(1));
    const [cid, quem, ing, produto] = fabricar.mock.calls[0] as [string, string, unknown[], unknown];
    expect([cid, quem]).toEqual(["c", "caio"]);
    expect(ing).toEqual([{ itemId: "rope-hempen", quantidade: 4 }, { itemId: "ingrediente-cera", quantidade: 2 }]);
    expect(produto).toEqual({ itemId: "torch", quantidade: 4 });
  });
  it("mostra o erro do servidor e não fecha a janela", async () => {
    inventario = [{ itemId: "rope-hempen", quantity: 5 }, { itemId: "ingrediente-cera", quantity: 3 }];
    fabricar.mockRejectedValueOnce(Error("O personagem não tem todos os ingredientes. Nada foi gasto."));
    await abrir();
    fireEvent.click(screen.getByRole("button", { name: "Fabricar" }));
    const janela = within(await screen.findByRole("dialog", { name: "Fabricar: Tocha dupla" }));
    fireEvent.change(janela.getByRole("combobox", { name: "Quem fabrica" }), { target: { value: "ana" } });
    await waitFor(() => expect((janela.getByRole("button", { name: "Fabricar" }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(janela.getByRole("button", { name: "Fabricar" }));
    expect(await janela.findByText(/Nada foi gasto/)).toBeTruthy();
  });
});
