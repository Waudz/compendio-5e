// @vitest-environment jsdom
// Seleção múltipla no estoque, venda e compra pela janela única: os pedidos chegam ao servidor como UM lote, com a origem do contexto.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderApp, me, memoryStorage } from "../testUtils";
import { activeKey } from "../CampaignsContext";
import type { CampaignApi, Membership } from "../campaigns";
import { codexDemo } from "../dev/codexDemo";
import type { EdicaoConhecimento } from "../compendio/conhecimento";
import { registrosEmMemoria } from "../registrosMemoria";
import { reiniciarImagensDeItens } from "../itens/imagensDeItens";

vi.mock("../compendio/consulta", async original => ({ ...(await original<typeof import("../compendio/consulta")>()), useIdentidades: () => ({ items: [{ id: "darius", nome: "Darius" }, { id: "lydia", nome: "Lydia" }], loading: false }) }));

const campaign = { id: "ca", name: "Mesa", description: "", created_at: "" };
beforeEach(() => {
  reiniciarImagensDeItens();
  vi.stubGlobal("localStorage", memoryStorage());
  localStorage.setItem(activeKey(me.id), "ca");
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 1000, bottom: 800, width: 1000, height: 800, toJSON() {} } as DOMRect);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const npc: EdicaoConhecimento = { category: "npc", systemId: "dnd5e-2014", title: "Gundren", description: [], fields: {}, secret: "" };
async function abrirLoja() {
  const codex = codexDemo(true, "ca");
  const gundren = await codex.save("ca", null, 0, npc);
  await codex.salvarDeposito!("ca", null, gundren, { nome: "Ferraria", tipo: "estoque", local: null });
  const [loja] = await codex.todosOsDepositos!("ca");
  await codex.conteudoDoDeposito!("ca", loja, [
    { id: "a", itemId: "dagger", quantity: 5, equipped: false, origin: "acquired" },
    { id: "t", itemId: "torch", quantity: 20, equipped: false, origin: "acquired" },
    { id: "l", itemId: "longsword", quantity: 3, equipped: false, origin: "acquired" },
  ], { a: { v: 2, u: "gp" }, t: { v: 1, u: "cp" } });
  const membership: Membership = { role: "mestre", campaign };
  await renderApp({ codex, registros: registrosEmMemoria("mestre"), api: { list: async () => ({ ok: true, data: [membership] }) } as unknown as CampaignApi });
  fireEvent.click(within(screen.getByRole("navigation", { name: "Menu principal" })).getByRole("button", { name: "Personagens" }));
  fireEvent.click((await screen.findAllByRole("button", { name: /^Gundren/ }))[0]);   // o cartão e outro atalho levam à mesma página
  fireEvent.click(await screen.findByRole("button", { name: "Inventário" }));
  return { codex, loja, gundren, pagina: within(await screen.findByRole("region", { name: "Estoques de Gundren" })) };
}

describe("venda e compra em lote", () => {
  it("seleciona mercadorias no estoque e leva as marcadas ao carrinho, com a origem do comércio aberto e sem cobrança quando o mestre desmarca", async () => {
    const { codex, loja, pagina } = await abrirLoja();
    const entregar = vi.spyOn(codex.entregaComercial!, "entregar");
    fireEvent.click(pagina.getByRole("button", { name: "Selecionar itens" })); fireEvent.click(pagina.getByRole("checkbox", { name: "Selecionar Adaga" })); fireEvent.click(pagina.getByRole("checkbox", { name: "Selecionar Tocha" }));
    expect(pagina.getByText("2 selecionados")).toBeTruthy();
    await waitFor(() => expect((pagina.getAllByRole("button", { name: "Vender" })[0] as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(pagina.getAllByRole("button", { name: "Vender" })[0]);   // o da barra de seleção
    const j = within(await screen.findByRole("dialog", { name: "Realizar venda" }));
    const destinos = j.getAllByLabelText(/^Destinatário de /);
    expect(destinos).toHaveLength(2);   // só o que foi marcado
    for (const d of destinos) fireEvent.change(d, { target: { value: "darius" } });
    fireEvent.change(j.getAllByLabelText(/^Quantidade de /)[0], { target: { value: "3" } });
    fireEvent.click(j.getByRole("button", { name: "Entrega" }));
    fireEvent.click(j.getByRole("button", { name: "Confirmar entrega" }));
    await waitFor(() => expect(entregar).toHaveBeenCalledTimes(1));
    expect(entregar.mock.calls[0][1]).toMatchObject({ storage: loja.id });
    expect(entregar.mock.calls[0][2]).toMatchObject([{ item: "a", destino: "darius", quantidade: 3 }, { item: "t", destino: "darius", quantidade: 1 }]);
    expect(entregar.mock.calls[0][4]).toEqual([]);
    fireEvent.click(await screen.findByRole("button", { name: "Concluir" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Entrega concluída" })).toBeNull());
    expect((await codex.todosOsDepositos!("ca"))[0].prices.a).toEqual({ v: 2, u: "gp" });   // o preço cadastrado não muda
  });

  it("edita preços e quantidades de vários itens de uma vez, sem mexer nos demais nem no catálogo", async () => {
    const { codex, pagina } = await abrirLoja();
    fireEvent.click(pagina.getByRole("button", { name: "Selecionar itens" })); fireEvent.click(pagina.getByRole("checkbox", { name: "Selecionar Adaga" })); fireEvent.click(pagina.getByRole("checkbox", { name: "Selecionar Tocha" }));
    fireEvent.click(pagina.getByRole("button", { name: "Preços e quantidades" }));
    const j = within(await screen.findByRole("dialog", { name: /Preços e quantidades de 2 itens/ }));
    expect((j.getByRole("spinbutton", { name: "Quantidade de Adaga" }) as HTMLInputElement).value).toBe("5");
    fireEvent.change(j.getByRole("spinbutton", { name: "Quantidade de Adaga" }), { target: { value: "8" } });
    fireEvent.change(j.getByRole("spinbutton", { name: "Preço de Tocha" }), { target: { value: "4" } });
    fireEvent.change(j.getByLabelText("Moeda de Tocha"), { target: { value: "sp" } });
    fireEvent.click(j.getByRole("button", { name: "Aplicar" }));
    await waitFor(async () => { const d = (await codex.todosOsDepositos!("ca"))[0]; expect(d.items.find(i => i.id === "a")!.quantity).toBe(8); });
    const d = (await codex.todosOsDepositos!("ca"))[0];
    expect(d.prices.t).toEqual({ v: 4, u: "sp" });
    expect(d.prices.a).toEqual({ v: 2, u: "gp" });
    expect(d.items.find(i => i.id === "l")!.quantity).toBe(3);
  });

  it("a ação individual do menu abre o mesmo carrinho, com um item e a cobrança automática ligada", async () => {
    const { codex, pagina } = await abrirLoja();
    const entregar = vi.spyOn(codex.entregaComercial!, "entregar").mockResolvedValue(undefined as never);
    vi.spyOn(codex, "guardador").mockResolvedValue({ items: [], coins: { gp: 10 } });
    await waitFor(() => expect((pagina.getAllByRole("button", { name: "Vender" })[0] as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(pagina.getByRole("button", { name: "Ações de Espada longa" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Vender" }));
    const j = within(await screen.findByRole("dialog", { name: "Realizar venda" }));
    expect(j.getByRole("button", { name: "Venda" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.change(j.getByLabelText(/^Destinatário de /), { target: { value: "lydia" } });
    fireEvent.change(j.getByLabelText(/^Preço unitário de /), { target: { value: "3" } });
    fireEvent.click(await j.findByRole("button", { name: "Confirmar venda · 3 PO" }));
    await waitFor(() => expect(entregar).toHaveBeenCalledTimes(1));
    expect(entregar.mock.calls[0][2]).toMatchObject([{ item: "l", destino: "lydia", quantidade: 1 }]);
    expect(entregar.mock.calls[0][4]).toEqual([{ pagador: "lydia", valor: 3, moeda: "gp" }]);
  });

  it("saldo insuficiente aparece no carrinho, que continua aberto, e nada se move", async () => {
    const { codex, loja, pagina } = await abrirLoja();
    vi.spyOn(codex.entregaComercial!, "entregar").mockRejectedValue(Error("Quem recebe não tem moedas suficientes. Nada foi alterado."));
    await waitFor(() => expect((pagina.getAllByRole("button", { name: "Vender" })[0] as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(pagina.getByRole("button", { name: "Ações de Adaga" })); fireEvent.click(screen.getByRole("menuitem", { name: "Vender" }));
    const j = within(await screen.findByRole("dialog", { name: "Realizar venda" }));
    fireEvent.change(j.getByLabelText(/^Destinatário de /), { target: { value: "darius" } });
    // a bolsa de Darius é lida antes: sem moedas, o carrinho avisa e não deixa confirmar
    expect(await j.findByText("Darius não tem moedas suficientes.")).toBeTruthy();
    expect((j.getByRole("button", { name: /Confirmar venda/ }) as HTMLButtonElement).disabled).toBe(true);
    // e se o banco recusar mesmo assim (outra sessão gastou antes), o carrinho continua aberto com o motivo
    vi.spyOn(codex, "guardador").mockResolvedValue({ items: [], coins: { gp: 10 } });
    fireEvent.change(j.getByLabelText(/^Destinatário de /), { target: { value: "lydia" } });
    fireEvent.click(await j.findByRole("button", { name: /Confirmar venda/ }));
    expect(await j.findByText(/Nada foi alterado/)).toBeTruthy();
    expect(screen.getByRole("dialog", { name: "Realizar venda" })).toBeTruthy();
    expect((await codex.todosOsDepositos!("ca"))[0].items.find(i => i.id === "a")!.quantity).toBe(5);
    expect(loja.items).toHaveLength(0);   // (o objeto antigo não é a fonte da verdade)
  });

  it("comprar itens: escolhe o personagem, marca no inventário dele e a mesma janela inverte origem e destino, sem exigir ficha do NPC", async () => {
    const { codex, loja, pagina } = await abrirLoja();
    await codex.salvarInventarioNpc!("ca", "darius", 0, [{ id: "g", itemId: "rope-hempen-50-feet", quantity: 4, equipped: false, origin: "acquired" }, { id: "h", itemId: "abacus", quantity: 1, equipped: false, origin: "acquired" }], { gp: 10 });
    const lote = vi.spyOn(codex, "negociarEmLote");
    fireEvent.click(pagina.getByRole("button", { name: "Comprar itens" }));
    const etapa = within(await screen.findByRole("dialog", { name: "Comprar itens" }));
    expect((etapa.getByRole("button", { name: "Continuar" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(etapa.getByLabelText("Personagem"), { target: { value: "darius" } });
    fireEvent.click(await etapa.findByRole("checkbox", { name: /Selecionar Corda/ }));
    fireEvent.click(etapa.getByRole("button", { name: "Continuar (1)" }));
    const j = within(await screen.findByRole("dialog", { name: "Comprar itens" }));
    expect(j.getByText(/Darius → Ferraria · 1 item selecionada/)).toBeTruthy();
    expect((j.getByLabelText("Personagem vendedor") as HTMLSelectElement).disabled).toBe(true);
    expect((j.getByLabelText("Pagar automaticamente") as HTMLInputElement).checked).toBe(true);   // cobrança automática é o padrão
    fireEvent.click(j.getByRole("button", { name: "Confirmar compra" }));
    await waitFor(() => expect(lote).toHaveBeenCalledTimes(1));
    expect(lote.mock.calls[0][1]).toMatchObject({ de: "darius", para: loja.id, pagar: true, linhas: [{ item: "g", quantidade: 1 }] });
  });
});
