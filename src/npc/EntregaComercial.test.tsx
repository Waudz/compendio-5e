// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { EntregaComercial } from "./EntregaComercial";
const entregar = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock("../compendio/conhecimento", () => ({ useCodexApi: () => ({ entregaComercial: { entregar } }) }));
vi.mock("../RegistrosContext", () => ({ useDenominacoesDaCampanha: () => ({ ativas: ["cp", "sp", "gp"], lista: [{ chave: "cp", sigla: "PC" }, { chave: "sp", sigla: "PP" }, { chave: "gp", sigla: "PO" }] }) }));
afterEach(() => { cleanup(); entregar.mockClear(); });

it("divide pagamento entre pagadores independentes e confirma um único pedido", async () => {
  const aoEntregar = vi.fn();
  render(<EntregaComercial cid="c" origem={{ storage: "d", version: 3 }}
    itens={[
      { item: "a", itemId: "pao", nome: "Pão de centeio", disponivel: 4, preco: { v: 3, u: "sp" } },
      { item: "b", nome: "Corda", disponivel: 2, preco: { v: 2, u: "sp" } },
    ]}
    pessoas={[{id:"a",nome:"Brenna"},{id:"b",nome:"Pedro"},{id:"c",nome:"Gorak"}]}
    aoFechar={() => {}} aoEntregar={aoEntregar}/>);
  const dialogo = within(screen.getByRole("dialog"));
  const destinos = dialogo.getAllByLabelText("Destinatário");
  fireEvent.change(destinos[0], {target:{value:"a"}});
  fireEvent.change(destinos[1], {target:{value:"b"}});
  const cobrar = dialogo.getByRole<HTMLInputElement>("checkbox", {name:"Cobrar moedas automaticamente"});
  expect(cobrar.checked).toBe(true);
  fireEvent.click(dialogo.getByRole("button", {name:"Selecionar todos os aventureiros"}));
  fireEvent.click(dialogo.getByRole("checkbox", {name:"Pedro"}));
  expect(dialogo.getByText("Brenna: 3 PP")).toBeTruthy();
  expect(dialogo.getByText("Gorak: 2 PP")).toBeTruthy();
  fireEvent.click(dialogo.getByRole("button", {name:"Confirmar entrega e cobrança"}));
  await waitFor(() => expect(aoEntregar).toHaveBeenCalledOnce());
  expect(entregar).toHaveBeenCalledExactlyOnceWith("c", {storage:"d",version:3}, [
    {item:"a",destino:"a",quantidade:1}, {item:"b",destino:"b",quantidade:1},
  ], expect.any(String), [{pagador:"a",valor:3,moeda:"sp"},{pagador:"c",valor:2,moeda:"sp"}]);
});
