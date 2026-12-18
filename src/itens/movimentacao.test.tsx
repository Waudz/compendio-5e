// @vitest-environment jsdom
/** A janela única de venda, compra e transferência: quantidade e preço com limites, total por moeda, pagamento opcional e operação repetida. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { JanelaMovimentacao, totalPorMoeda, textoDoTotal, type LinhaMov } from "./Movimentacao";
import { useSelecaoDe as useSelecao } from "../ui/SelecaoMultipla";

afterEach(cleanup);
const linhas = (): LinhaMov[] => [
  { chave: "a", nome: "Adaga", imagem: null, disponivel: 5, quantidade: 1, preco: { v: 2, u: "gp" } },
  { chave: "b", nome: "Tocha", imagem: null, disponivel: 20, quantidade: 1, preco: { v: 1, u: "cp" } },
  { chave: "c", nome: "Rações", imagem: null, disponivel: 15, quantidade: 1, preco: { v: 5, u: "sp" } },
];
const abrir = (modo: "venda" | "compra" | "transferencia", sobre: Partial<Parameters<typeof JanelaMovimentacao>[0]> = {}) => {
  const onConfirmar = vi.fn(async () => undefined), onFechar = vi.fn();
  render(<JanelaMovimentacao modo={modo} origem="Taberna" contrapartes={[{ id: "p1", nome: "Darius" }, { id: "p2", nome: "Lydia" }]} rotuloContraparte="Personagem" linhas={linhas()} emLote onConfirmar={onConfirmar} onFechar={onFechar} {...sobre}/>);
  return { onConfirmar, onFechar, j: within(screen.getByRole("dialog")) };
};

describe("total por moeda", () => {
  it("soma cada denominação sem converter e ignora o que é grátis", () => {
    expect(textoDoTotal(totalPorMoeda([{ quantidade: 2, preco: { v: 2, u: "gp" } }, { quantidade: 1, preco: { v: 15, u: "gp" } }, { quantidade: 1, preco: { v: 5, u: "sp" } }, { quantidade: 3, preco: { v: 1, u: "cp" } }, { quantidade: 4, preco: { v: 0, u: "gp" } }]))).toBe("19 PO 5 PP 3 PC");
    expect(textoDoTotal([])).toBe("0 PO");
  });
});

describe("janela de venda", () => {
  it("começa com quantidade 1 e o preço do estoque; limita a quantidade ao disponível e aceita preço zero, nunca negativo", () => {
    const { j } = abrir("venda");
    expect(j.getByText("Vender itens")).toBeTruthy();
    expect(j.getByText(/Taberna · 3 mercadorias selecionadas/)).toBeTruthy();
    expect((j.getByRole("spinbutton", { name: "Quantidade de Adaga" }) as HTMLInputElement).value).toBe("1");
    expect((j.getByRole("spinbutton", { name: "Preço unitário de Adaga" }) as HTMLInputElement).value).toBe("2");
    expect((j.getByRole("button", { name: "Diminuir: Quantidade de Adaga" }) as HTMLButtonElement).disabled).toBe(true);   // nunca abaixo de 1
    fireEvent.change(j.getByRole("spinbutton", { name: "Quantidade de Adaga" }), { target: { value: "99" } });
    expect((j.getByRole("spinbutton", { name: "Quantidade de Adaga" }) as HTMLInputElement).value).toBe("5");   // o estoque
    expect((j.getByRole("button", { name: "Aumentar: Quantidade de Adaga" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(j.getByRole("spinbutton", { name: "Preço unitário de Adaga" }), { target: { value: "-4" } });
    expect((j.getByRole("spinbutton", { name: "Preço unitário de Adaga" }) as HTMLInputElement).value).toBe("0");
    expect(j.getByLabelText("Subtotal de Adaga").textContent).toBe("Grátis");
    fireEvent.click(j.getByRole("button", { name: "Aumentar: Preço unitário de Tocha" }));
    expect(j.getByLabelText("Subtotal de Tocha").textContent).toBe("2 PC");
  });
  it("recalcula subtotal e total na hora, com a moeda trocada; o X retira a linha da operação", () => {
    const { j } = abrir("venda");
    fireEvent.click(j.getByRole("button", { name: "Aumentar: Quantidade de Adaga" })); fireEvent.click(j.getByRole("button", { name: "Aumentar: Quantidade de Adaga" }));
    expect(j.getByLabelText("Subtotal de Adaga").textContent).toBe("6 PO");
    expect(j.getByLabelText("Total da venda").textContent).toBe("6 PO 5 PP 1 PC");
    fireEvent.change(j.getByLabelText("Moeda de Rações"), { target: { value: "gp" } });
    expect(j.getByLabelText("Total da venda").textContent).toBe("11 PO 1 PC");
    fireEvent.click(j.getByRole("button", { name: "Retirar Tocha da operação" }));
    expect(j.queryByText("Tocha")).toBeNull();
    expect(j.getByLabelText("Total da venda").textContent).toBe("11 PO");
  });
  it("o pagamento automático começa marcado e o texto de ajuda acompanha; sem personagem não confirma", async () => {
    const { j, onConfirmar } = abrir("venda");
    const pagar = j.getByLabelText("Descontar moedas automaticamente") as HTMLInputElement;
    expect(pagar.checked).toBe(true);
    expect(j.getByText("Transferir itens e movimentar moedas automaticamente.")).toBeTruthy();
    expect((j.getByRole("button", { name: "Confirmar venda" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(j.getByLabelText("Personagem"), { target: { value: "p1" } });
    fireEvent.click(j.getByRole("button", { name: "Confirmar venda" }));
    await waitFor(() => expect(onConfirmar).toHaveBeenCalledTimes(1));
    expect(onConfirmar.mock.calls[0] as unknown[]).toEqual([expect.objectContaining({ contraparte: "p1", pagar: true, linhas: [expect.objectContaining({ chave: "a", quantidade: 1 }), expect.anything(), expect.anything()] }), expect.any(String)]);
    fireEvent.click(pagar);
    expect(j.getByText("Transferir somente os itens.")).toBeTruthy();
  });
  it("repetir o mesmo pedido depois de uma falha reaproveita a operação; mudar o pedido cria outra", async () => {
    const onConfirmar = vi.fn(async () => { if (onConfirmar.mock.calls.length === 1) throw Error("Moedas insuficientes. Nada foi alterado."); });
    const { j } = abrir("venda", { onConfirmar });
    fireEvent.change(j.getByLabelText("Personagem"), { target: { value: "p1" } });
    fireEvent.click(j.getByLabelText("Descontar moedas automaticamente"));
    fireEvent.click(j.getByRole("button", { name: "Confirmar venda" }));
    expect(await j.findByText(/Moedas insuficientes/)).toBeTruthy();
    fireEvent.click(j.getByRole("button", { name: "Confirmar venda" }));
    await waitFor(() => expect(onConfirmar).toHaveBeenCalledTimes(2));
    const [primeira, segunda] = onConfirmar.mock.calls as unknown as [unknown, string][][];
    expect(primeira[1]).toBe(segunda[1]);
    fireEvent.click(j.getByRole("button", { name: "Aumentar: Quantidade de Tocha" }));
    fireEvent.click(j.getByRole("button", { name: "Confirmar venda" }));
    await waitFor(() => expect(onConfirmar).toHaveBeenCalledTimes(3));
    expect((onConfirmar.mock.calls[2] as unknown as [unknown, string])[1]).not.toBe(primeira[1]);
  });
  it("sem a atualização do banco só uma linha por operação; não há movimentação parcial escondida", () => {
    const { j } = abrir("venda", { emLote: false, contraparteInicial: "p1" });
    expect((j.getByRole("button", { name: "Confirmar venda" }) as HTMLButtonElement).disabled).toBe(true);
    expect(j.getByText(/não está disponível nesta campanha/)).toBeTruthy();
    fireEvent.click(j.getByRole("button", { name: "Retirar Tocha da operação" })); fireEvent.click(j.getByRole("button", { name: "Retirar Rações da operação" }));
    expect((j.getByRole("button", { name: "Confirmar venda" }) as HTMLButtonElement).disabled).toBe(false);
  });
});

describe("compra e transferência", () => {
  it("a compra tem a opção de pagar; a transferência não tem preço, subtotal nem pagamento", () => {
    const compra = abrir("compra");
    expect(compra.j.getByText("Comprar itens")).toBeTruthy();
    expect(compra.j.getByLabelText("Pagar automaticamente")).toBeTruthy();
    cleanup();
    const t = abrir("transferencia", { rotuloContraparte: "Destinatário" });
    expect(t.j.getByText("Transferir itens")).toBeTruthy();
    expect(t.j.queryByRole("spinbutton", { name: /Preço/ })).toBeNull();
    expect(t.j.queryByLabelText(/automaticamente/)).toBeNull();
    expect(t.j.queryByLabelText("Total da venda")).toBeNull();
    expect(t.j.getByText(/3 unidades/)).toBeTruthy();
  });
});

describe("seleção múltipla", () => {
  function Lista({ ids }: { ids: string[] }) {
    const s = useSelecao(ids);
    return <div><button onClick={s.marcarTodos}>todos</button><button onClick={() => s.alternar("b")}>b</button><button onClick={s.limpar}>limpar</button><output>{[...s.marcados].join(",")}|{s.n}|{String(s.todos)}</output></div>;
  }
  it("marca, alterna, seleciona todos, limpa e esquece o que saiu da lista", () => {
    const { rerender, container } = render(<Lista ids={["a", "b", "c"]}/>);
    const saida = () => container.querySelector("output")!.textContent;
    fireEvent.click(screen.getByText("b")); expect(saida()).toBe("b|1|false");
    fireEvent.click(screen.getByText("todos")); expect(saida()).toBe("a,b,c|3|true");
    rerender(<Lista ids={["a", "c"]}/>); expect(saida()).toBe("a,c|2|true");   // o item vendido deixa de contar
    fireEvent.click(screen.getByText("limpar")); expect(saida()).toBe("|0|false");
  });
});
