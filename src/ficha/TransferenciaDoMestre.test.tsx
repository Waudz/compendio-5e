// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TransferenciaDoMestre } from "./TransferenciaDoMestre";

const { lista, conhecimento, api } = vi.hoisted(() => ({
  lista: { lista: [{ id: "p2", nome: "Lyra" }, { id: "n1", nome: "Aldric (NPC)" }] },
  conhecimento: { items: [{ id: "loc1", category: "location", title: "Prisão de Daggerford", fields: {} }, { id: "n2", category: "npc", title: "Guarda sem ficha", fields: {} }] },
  api: { todosOsDepositos: async () => [{ id: "bau", name: "Baú da Prisão", kind: "deposito", locationId: "loc1", noteId: null, items: [], coins: {}, prices: {}, version: 1 }] },
}));
vi.mock("./DialogosItem", () => ({ useDestinos: () => lista }));
vi.mock("../compendio/conhecimento", () => ({ useConhecimento: () => conhecimento, useCodexApi: () => api }));
vi.mock("../rules/nome-exibicao", () => ({ nomeDoRegistro: (e: { title: string }) => e.title }));
vi.mock("../ui/Modal", () => ({ Modal: ({ children, acoes }: { children: React.ReactNode; acoes: React.ReactNode }) => <div>{children}{acoes}</div> }));
vi.mock("../itens/Movimentacao", async () => ({
  ...(await vi.importActual<object>("../itens/Movimentacao")),
}));

const linhas = [{ chave: "a", nome: "Espada", imagem: null, disponivel: 3, quantidade: 1 }, { chave: "b", nome: "Poção", imagem: null, disponivel: 5, quantidade: 1 }];

afterEach(cleanup);
describe("transferência do mestre", () => {
  it("lista por categoria com o local do recipiente, busca, todas as unidades, moedas e confirma uma só operação", async () => {
    const onConfirmar = vi.fn(async () => {});
    render(<TransferenciaDoMestre campaignId="c" origemId="p1" origemNome="Elythelis" linhas={linhas} carteira={{ gp: 25, sp: 7 }} tudo={false} onConfirmar={onConfirmar} onFechar={() => {}}/>);
    await screen.findByText("Baú da Prisão");
    expect(screen.getByText("Local: Prisão de Daggerford")).toBeTruthy();
    expect(screen.getByText("Guarda sem ficha")).toBeTruthy();   // NPC sem ficha também é destino
    expect(screen.getByRole("group", { name: "Recipientes" })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Buscar destinatário"), { target: { value: "prisao" } });
    expect(screen.queryByText("Lyra")).toBeNull();
    fireEvent.click(screen.getByText("Baú da Prisão"));
    fireEvent.click(screen.getByText("Todas as unidades"));
    fireEvent.click(screen.getByLabelText(/Incluir moedas/));
    fireEvent.click(screen.getByText("Confirmar transferência"));
    await waitFor(() => expect(onConfirmar).toHaveBeenCalledTimes(1));
    const [lote] = onConfirmar.mock.calls[0] as unknown as [{ de: string; para: string; linhas: unknown[]; moedas: Record<string, number> }];
    expect(lote).toMatchObject({ de: "p1", para: "bau", linhas: [{ item: "a", quantidade: 3 }, { item: "b", quantidade: 5 }], moedas: { gp: 25, sp: 7 } });
  });
  it("Transferir tudo já abre com as moedas incluídas e exige destinatário", async () => {
    render(<TransferenciaDoMestre campaignId="c" origemId="p1" origemNome="Elythelis" linhas={linhas.map(l => ({ ...l, quantidade: l.disponivel }))} carteira={{ gp: 25 }} tudo onConfirmar={async () => {}} onFechar={() => {}}/>);
    await screen.findByText("Baú da Prisão");
    expect((screen.getByLabelText(/Incluir moedas/) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByText("Confirmar transferência") as HTMLButtonElement).disabled).toBe(true);
  });
});
