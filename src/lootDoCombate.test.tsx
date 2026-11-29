// @vitest-environment jsdom
/** Loot na Iniciativa: o mesmo andamento da página do encontro, com a entrega única no servidor. O servidor é testado no banco local. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const distribuirLoot = vi.fn(async (..._a: unknown[]) => ({ encounterVersion: 8 }));
vi.mock("./compendio/conhecimento", async original => ({
  ...(await original<typeof import("./compendio/conhecimento")>()),
  useCodexApi: () => ({ distribuirLoot, holders: async () => [] }),
  useConhecimento: () => ({ items: [{ id: "d1", category: "discovery", title: "Carta lacrada", visible: false, revealed: [], fields: { type: "Carta" } }] }),
}));
vi.mock("./compendio/consulta", async original => ({ ...(await original<typeof import("./compendio/consulta")>()), useIdentidades: () => ({ items: [{ id: "darius", nome: "Darius" }, { id: "lydia", nome: "Lydia" }] }) }));
vi.mock("./compendio/dadosDaCampanha", async original => ({ ...(await original<typeof import("./compendio/dadosDaCampanha")>()), useBancoDeItens: () => true }));
vi.mock("./CampaignsContext", async original => ({ ...(await original<typeof import("./CampaignsContext")>()), useCampaigns: () => ({ active: { campaign: { id: "c" }, role: "mestre" } }) }));
vi.mock("./catalogue/campanha", async original => ({ ...(await original<typeof import("./catalogue/campanha")>()), useVersaoCatalogo: () => 0 }));

import { LootDoCombate } from "./LootEncontro";
import type { Encontro } from "./combate";
import type { LinhaLoot } from "./loot";

const linha = (id: string, extra: Partial<LinhaLoot>): LinhaLoot => ({ id, lootId: id, origem: { tipo: "recompensa" }, nome: id, quantidade: 1, coletada: 0, distribuida: 0, ...extra });
const encontro: Encontro = { id: "e1", nome: "Emboscada", participantes: [], atual: { criaturas: [], loot: [
  linha("Ouro", { moeda: "gp", quantidade: 30 }), linha("Tocha", { itemId: "torch", quantidade: 5 }), linha("Anel", { itemId: "ring-of-protection" }), linha("Carta", { nome: "Carta lacrada", descobertaId: "d1" }),
  linha("Corda", { itemId: "abacus", quantidade: 3, coletada: 2, distribuida: 2, entregue: 2 }),
] } };
const coleta = { pronto: true, versao: () => 7, reler: vi.fn() };
const linhaDe = (nome: RegExp) => within(screen.getAllByRole("listitem").find(li => nome.test(li.querySelector("strong")?.textContent ?? ""))!);

beforeEach(() => distribuirLoot.mockClear());
afterEach(cleanup);

describe("loot na Iniciativa", () => {
  it("vem recolhido; só o item mágico pede identificação; documento, item comum e moedas não", () => {
    render(<LootDoCombate encontros={[encontro]} salvar={() => {}} coleta={coleta}/>);
    expect(screen.queryByRole("list")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Loot do combate (5 a distribuir)" }));
    expect(linhaDe(/Anel/).getByRole("checkbox", { name: "Não identificado" })).toBeTruthy();
    for (const nome of [/Carta/, /Tocha/, /peças de ouro/]) expect(linhaDe(nome).queryByRole("checkbox")).toBeNull();
  });
  it("entrega partes diferentes a pessoas diferentes, com a versão dos encontros, e relê depois", async () => {
    render(<LootDoCombate encontros={[encontro]} salvar={() => {}} coleta={coleta}/>);
    fireEvent.click(screen.getByRole("button", { name: /Loot do combate/ }));
    const entregar = async (nome: RegExp, destino: string, quantidade?: string) => {
      const l = linhaDe(nome), antes = distribuirLoot.mock.calls.length;
      if (quantidade) fireEvent.change(l.getByRole("textbox", { name: /Quantidade a mover/ }), { target: { value: quantidade } });
      fireEvent.change(l.getByRole("combobox"), { target: { value: destino } });
      fireEvent.click(l.getByRole("button", { name: /^Distribuir / }));
      await waitFor(() => expect(distribuirLoot.mock.calls.length).toBe(antes + 1));
      await waitFor(() => expect((l.getByRole("button", { name: /^Distribuir / }) as HTMLButtonElement).textContent).toBe("Distribuir"));
    };
    await entregar(/peças de ouro/, "darius", "10");
    await entregar(/Tocha/, "lydia", "2");
    await entregar(/Carta/, "darius");
    await entregar(/Anel/, "lydia");
    expect(distribuirLoot.mock.calls.map(c => c[1])).toEqual([
      expect.objectContaining({ linhaId: "Ouro", destino: "darius", quantidade: 10, mask: null, versao: 7, encontroId: "e1" }),
      expect.objectContaining({ linhaId: "Tocha", destino: "lydia", quantidade: 2, mask: null }),
      expect.objectContaining({ linhaId: "Carta", destino: "darius", quantidade: 1, mask: null }),
      expect.objectContaining({ linhaId: "Anel", destino: "lydia", quantidade: 1, mask: expect.objectContaining({ nome: "Anel desconhecido" }) }),
    ]);
    expect(coleta.reler).toHaveBeenCalled();
  });
  it("o que já foi para um inventário não pode ser desfeito pelo registro; sem nuvem, vale o registro manual", () => {
    const { unmount } = render(<LootDoCombate encontros={[encontro]} salvar={() => {}} coleta={coleta}/>);
    fireEvent.click(screen.getByRole("button", { name: /Loot do combate/ }));
    expect((linhaDe(/Corda/).getByRole("button", { name: /Desfazer distribuição/ }) as HTMLButtonElement).disabled).toBe(true);
    unmount();
    render(<LootDoCombate encontros={[encontro]} salvar={() => {}}/>);
    fireEvent.click(screen.getByRole("button", { name: /Loot do combate/ }));
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(linhaDe(/Tocha/).getByRole("button", { name: "Distribuir Tocha" })).toBeTruthy();
    expect(linhaDe(/Carta/).getByText(/exige os encontros salvos/)).toBeTruthy();
  });
});
