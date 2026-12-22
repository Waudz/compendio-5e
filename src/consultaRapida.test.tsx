// @vitest-environment jsdom
// Consulta rápida da criatura em jogo: números da instância, atributos com modificador e ações do Bestiário, numa janela ancorada.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
vi.mock("./CampaignsContext", () => ({ useCampaigns: () => ({ active: { role: "mestre", campaign: { id: "c1", name: "Teste" } } }) }));
import { ConsultaRapidaCriatura } from "./ConsultaRapidaCriatura";
import { CriaturaIdentidade } from "./CriaturaIdentidade";

afterEach(cleanup);
describe("consulta rápida de criatura", () => {
  it("mostra PV e CA da instância, atributos com modificador e os ataques", async () => {
    render(<ConsultaRapidaCriatura monstroId="goblin" nome="Goblin 2" emJogo={{ pv: 3, pvMax: 7, ca: 17 }}/>);
    const bloco = await screen.findByLabelText("Consulta rápida de Goblin 2");
    expect(within(bloco).getByText("3/7")).toBeTruthy();
    expect(within(bloco).getByText("17")).toBeTruthy();
    const atributos = within(bloco).getByRole("list", { name: "Atributos" });
    expect(within(atributos).getAllByRole("listitem")).toHaveLength(6);
    expect(within(atributos).getByText("+2")).toBeTruthy();   // Destreza 14
    expect(within(bloco).getAllByText("Cimitarra").length).toBeTruthy();
    expect(within(bloco).getAllByText(/\+4 para atingir/).length).toBeGreaterThan(0);
  });
  it("ações próprias da instância substituem as do Bestiário", async () => {
    render(<ConsultaRapidaCriatura monstroId="goblin" nome="Goblin chefe" emJogo={{ habilidades: { tracos: [], acoes: [{ n: "Machado do chefe", en: "Boss axe", t: "Ataque Corpo a Corpo com Arma: +6 para atingir, um alvo. Acerto: 9 (1d12 + 3) de dano cortante.", tr: true }] } }}/>);
    expect(await screen.findAllByText("Machado do chefe")).toBeTruthy();
    expect(screen.queryByText("Cimitarra")).toBeNull();
  });
  it("na Iniciativa, o nome abre a janela flutuante sem sair da tela e fecha com Escape", async () => {
    render(<CriaturaIdentidade nome="Goblin 1" tipo="monstro" referencia={{ tipo: "monstro", id: "goblin" }} instancia={{ pv: 7, pvMax: 7 }} consultaRapida={{ pv: 7, pvMax: 7 }}/>);
    fireEvent.click(screen.getByRole("button", { name: "Consultar Goblin 1" }));
    const janela = await screen.findByRole("dialog", { name: "Consulta rápida de Goblin 1" });
    expect(await within(janela).findAllByText("Cimitarra")).toBeTruthy();
    expect(within(janela).getByRole("button", { name: "Abrir ficha completa" })).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Consulta rápida de Goblin 1" })).toBeNull();
  });
});
