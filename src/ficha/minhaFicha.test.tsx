// "Ficha" do jogador no computador: abre o personagem ativo, troca entre os próprios e lembra a escolha.
// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { activeKey } from "../CampaignsContext";
import type { CampaignApi, Membership } from "../campaigns";
import { registrosEmMemoria } from "../registrosMemoria";
import type { Registro } from "../registros";
import { me, memoryStorage, renderApp } from "../testUtils";

const camp = { id: "ca", name: "Mesa", description: "", created_at: "" };
const api = { list: async () => ({ ok: true, data: [{ role: "jogador", campaign: camp } as Membership] }) } as unknown as CampaignApi;
const pc = (id: string, title: string, updatedAt: string): Registro => ({ id, campaignId: "ca", ownerId: me.id, kind: "character", title, visibility: "private", meta: { classe: "Clériga", nivel: 1 }, updatedAt } as unknown as Registro);
const montar = async (dados: Registro[]) => { localStorage.setItem(activeKey(me.id), "ca"); await renderApp({ api, registros: registrosEmMemoria("jogador", me.id, [], { dados }) }); };
const abrirFicha = async () => fireEvent.click(await within(screen.getByRole("navigation", { name: "Menu principal" })).findByRole("button", { name: "Ficha" }));
const nome = async (esperado: string) => waitFor(() => expect((screen.getByRole("textbox", { name: "Nome" }) as HTMLInputElement).value).toBe(esperado));

beforeEach(() => {
  vi.stubGlobal("localStorage", memoryStorage());
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(() => ({ x: 0, y: 0, left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600, toJSON() {} }) as DOMRect);
  window.history.pushState({}, "", "/");
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it("abre o personagem ativo, troca dentro da ficha e lembra depois de reabrir", async () => {
  const dados = [pc("p1", "Lydia", "2026-02-01T00:00:00Z"), pc("p2", "Torin", "2026-03-01T00:00:00Z")];
  await montar(dados); await abrirFicha();
  await nome("Torin");
  expect(within(screen.getByRole("navigation", { name: "Menu principal" })).queryByRole("button", { name: "Personagens" })).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Personagem ativo"), { target: { value: "p1" } });
  await nome("Lydia");
  cleanup(); await montar(dados); await abrirFicha();
  await nome("Lydia");
});

it("sem personagem: estado vazio com criação, sem abrir o criador sozinho", async () => {
  await montar([]); await abrirFicha();
  await screen.findByTestId("ficha-vazia");
  expect(screen.getByRole("button", { name: "Criar personagem" })).toBeTruthy();
  expect(screen.queryByLabelText("Nome do personagem")).toBeNull();
});
