// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { EntregaComercial } from "./EntregaComercial";
const entregar = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const bolsas = vi.hoisted(() => ({ a: { gp: 10 }, b: { cp: 3 }, c: { gp: 1 } } as Record<string, Record<string, number>>));
const guardador = vi.hoisted(() => vi.fn(async (_cid: string, id: string) => ({ items: [], coins: bolsas[id] ?? {} })));
const v0073 = vi.hoisted(() => ({ ok: false }));
const api = vi.hoisted(() => ({ entregar: undefined as unknown, v0073: async () => false }));
vi.mock("../compendio/conhecimento", () => ({ useCodexApi: () => ({ entregaComercial: Object.assign(api, { entregar, v0073: async () => v0073.ok }), guardador }) }));
vi.mock("../RegistrosContext", () => ({ useDenominacoesDaCampanha: () => ({ ativas: ["cp", "sp", "gp"], lista: [{ chave: "cp", sigla: "PC" }, { chave: "sp", sigla: "PP" }, { chave: "gp", sigla: "PO" }] }) }));
afterEach(() => { cleanup(); entregar.mockClear(); guardador.mockClear(); });

const pessoas = [{ id: "a", nome: "Brenna" }, { id: "b", nome: "Pedro" }, { id: "c", nome: "Gorak" }];

it("quem paga é independente de quem recebe: uma pessoa paga tudo e a bolsa aparece antes de confirmar", async () => {
  const aoEntregar = vi.fn();
  render(<EntregaComercial cid="c" origem={{ storage: "d", version: 3 }}
    itens={[
      { item: "a", itemId: "pao", nome: "Pão de centeio", disponivel: 4, preco: { v: 3, u: "sp" } },
      { item: "b", nome: "Corda", disponivel: 2, preco: { v: 2, u: "sp" } },
    ]}
    pessoas={pessoas} aoFechar={() => {}} aoEntregar={aoEntregar}/>);
  const j = within(screen.getByRole("dialog", { name: "Realizar venda" }));
  fireEvent.change(j.getByLabelText("Destinatário de Pão de centeio"), { target: { value: "a" } });
  fireEvent.change(j.getByLabelText("Destinatário de Corda"), { target: { value: "b" } });
  // padrão: cada um paga o que recebe; Pedro tem só 3 PC
  expect(await j.findByText("Pedro não tem moedas suficientes.")).toBeTruthy();
  expect(j.getByRole<HTMLButtonElement>("button", { name: /Confirmar venda/ }).disabled).toBe(true);
  fireEvent.change(j.getByLabelText("Quem paga"), { target: { value: "um" } });
  fireEvent.change(j.getByLabelText("Pagador"), { target: { value: "c" } });
  expect(await j.findByText("Bolsa: 1 PO → 5 PP")).toBeTruthy();
  fireEvent.click(j.getByRole("button", { name: "Confirmar venda · 5 PP" }));
  await waitFor(() => expect(entregar).toHaveBeenCalledOnce());
  expect(entregar).toHaveBeenCalledExactlyOnceWith("c", { storage: "d", version: 3 }, [
    { item: "a", destino: "a", quantidade: 1 }, { item: "b", destino: "b", quantidade: 1 },
  ], expect.any(String), [{ pagador: "c", valor: 5, moeda: "sp" }]);
  // recibo fica na tela até o mestre fechar
  const recibo = await screen.findByRole("dialog", { name: "Venda concluída" });
  expect(within(recibo).getByText(/pagou 5 PP/)).toBeTruthy();
  expect(aoEntregar).not.toHaveBeenCalled();
  fireEvent.click(within(recibo).getByRole("button", { name: "Concluir" }));
  expect(aoEntregar).toHaveBeenCalledOnce();
});

it("divide igualmente, aplica desconto e cortesia, e Entrega não movimenta moedas", async () => {
  render(<EntregaComercial cid="c" origem={{ storage: "d", version: 3 }}
    itens={[{ item: "a", nome: "Corda", disponivel: 9, preco: { v: 1, u: "gp" } }, { item: "x", nome: "Vela", disponivel: 9, preco: { v: 1, u: "cp" } }]}
    pessoas={pessoas.slice(0, 2)} aoFechar={() => {}} aoEntregar={() => {}} />);
  const j = within(screen.getByRole("dialog"));
  fireEvent.click(j.getByRole("button", { name: "Um para cada: Corda" }));
  expect(j.getAllByLabelText("Destinatário de Corda").map(s => (s as HTMLSelectElement).value)).toEqual(["a", "b"]);
  fireEvent.change(j.getByLabelText("Destinatário de Vela"), { target: { value: "b" } });
  fireEvent.click(j.getByRole("button", { name: "Cortesia: Vela sai de graça" }));
  fireEvent.change(j.getByLabelText("Desconto (%)"), { target: { value: "10" } });
  fireEvent.change(j.getByLabelText("Quem paga"), { target: { value: "igual" } });
  fireEvent.click(j.getByRole("button", { name: "Selecionar todos" }));
  bolsas.b = { gp: 5 };
  fireEvent.click(j.getByRole("button", { name: "Confirmar venda · 1 PO 8 PP" }));
  await waitFor(() => expect(entregar).toHaveBeenCalledOnce());
  expect(entregar.mock.calls[0][4]).toEqual([{ pagador: "a", valor: 9, moeda: "sp" }, { pagador: "b", valor: 9, moeda: "sp" }]);
  cleanup(); entregar.mockClear();

  render(<EntregaComercial cid="c" origem={{ storage: "d", version: 3 }}
    itens={[{ item: "a", nome: "Corda", disponivel: 9, preco: { v: 1, u: "gp" } }]}
    pessoas={pessoas.slice(0, 1)} aoFechar={() => {}} aoEntregar={() => {}} />);
  const k = within(screen.getByRole("dialog"));
  fireEvent.click(k.getByRole("button", { name: "Entrega" }));
  fireEvent.click(k.getByRole("button", { name: "Confirmar entrega" }));
  await waitFor(() => expect(entregar).toHaveBeenCalledOnce());
  expect(entregar.mock.calls[0][4]).toEqual([]);
  expect(await screen.findByRole("dialog", { name: "Entrega concluída" })).toBeTruthy();
});

it("com a 0073, um NPC acompanhante pode pagar pelos personagens", async () => {
  v0073.ok = true; bolsas.npc = { gp: 3 };
  render(<EntregaComercial cid="c" origem={{ storage: "d", version: 3 }}
    itens={[{ item: "a", nome: "Corda", disponivel: 9, preco: { v: 2, u: "gp" } }]}
    pessoas={pessoas.slice(0, 1)} npcs={[{ id: "npc", nome: "Escudeiro" }]} aoFechar={() => {}} aoEntregar={() => {}} />);
  const j = within(screen.getByRole("dialog"));
  fireEvent.change(j.getByLabelText("Quem paga"), { target: { value: "um" } });
  await j.findByRole("option", { name: "Escudeiro" });
  fireEvent.change(j.getByLabelText("Pagador"), { target: { value: "npc" } });
  expect(await j.findByText("Bolsa: 3 PO → 1 PO")).toBeTruthy();
  fireEvent.click(j.getByRole("button", { name: "Confirmar venda · 2 PO" }));
  await waitFor(() => expect(entregar).toHaveBeenCalledOnce());
  expect(entregar.mock.calls[0][4]).toEqual([{ pagador: "npc", valor: 2, moeda: "gp" }]);
  v0073.ok = false;
});
