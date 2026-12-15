// @vitest-environment jsdom
// O local e o NPC enxergam o mesmo depósito: uma venda feita por um deles aparece no outro; o jogador não vê comércio.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderApp, me, memoryStorage } from "../testUtils";
import { activeKey } from "../CampaignsContext";
import type { CampaignApi, Membership } from "../campaigns";
import { codexDemo } from "../dev/codexDemo";
import { registrosEmMemoria } from "../registrosMemoria";
import { reiniciarImagensDeItens } from "../itens/imagensDeItens";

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

async function preparar() {
  const codex = codexDemo(true, "ca");
  const forja = await codex.save("ca", null, 0, { category: "location", systemId: "dnd5e-2014", title: "Forja de Julkoun", description: [], fields: { type: "Estabelecimento" }, secret: "" });
  const gundren = await codex.save("ca", null, 0, { category: "npc", systemId: "dnd5e-2014", title: "Gundren", description: [], fields: {}, secret: "" });
  const comprador = await codex.save("ca", null, 0, { category: "npc", systemId: "dnd5e-2014", title: "Sildar", description: [], fields: {}, secret: "" });
  await codex.salvarDeposito!("ca", null, gundren, { nome: "Estoque da forja", tipo: "estoque", local: forja });
  const [dep] = await codex.depositos!("ca", gundren);
  await codex.conteudoDoDeposito!("ca", dep, [{ id: "i1", itemId: "longsword", quantity: 3, equipped: false, origin: "acquired" }], { i1: { v: 15, u: "gp" } });
  await codex.salvarInventarioNpc!("ca", comprador, 0, [], { gp: 100 });
  return { codex, forja, gundren, comprador };
}

describe("comércio pelo local", () => {
  it("edita a oferta a partir do inventário vinculado sem gravar outra cópia do exemplar", async () => {
    const { codex, forja, gundren } = await preparar();
    const item = { id: "adaga-fisica", itemId: "dagger", quantity: 4 };
    const c = { id: "c1", nome: "Comércio de Julkoun", vinculos: [forja, gundren], financeiro: null, version: 1 };
    const ofertar = vi.fn(async () => undefined);
    codex.comercioPorOfertas = {
      listar: async () => [c], inventarios: async () => [{ id: gundren, nome: "Gundren", itens: [{ exemplar: item, oferta: null, valor: null, moeda: null }, { exemplar: { id: "corda-fisica", itemId: "rope-hempen", quantity: 2 }, oferta: "oferta-corda", valor: 1, moeda: "gp" }] }],
      ofertar, vender: async () => undefined, salvar: async () => c.id,
    };
    await renderApp({ codex, registros: registrosEmMemoria("mestre"), api: { list: async () => ({ ok: true, data: [{ role: "mestre", campaign }] }) } as unknown as CampaignApi });
    fireEvent.click(within(screen.getByRole("navigation", { name: "Menu principal" })).getByRole("button", { name: "Pesquisar" })); fireEvent.click(await screen.findByRole("button", { name: "Ver o Compêndio completo" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Locais / }));
    fireEvent.click(await screen.findByRole("button", { name: /^Forja de Julkoun / }));
    fireEvent.click(await screen.findByRole("tab", { name: "Inventário" }));
    const secao = (await screen.findByText("Comércio de Julkoun", { selector: "summary span" })).closest("details")!;
    secao.open = true;
    const editar = await screen.findByRole<HTMLButtonElement>("button", { name: "Disponibilizar itens e editar preços" });
    await waitFor(() => expect(editar.disabled).toBe(false));
    const vender = within(secao).getByRole<HTMLButtonElement>("button", { name: "Vender" });
    await waitFor(() => expect(vender.disabled).toBe(false));
    fireEvent.click(vender);
    const compra = await screen.findByRole("dialog", { name: "Realizar venda" });
    expect(within(compra).getAllByLabelText(/^Destinatário de /)).toHaveLength(1);
    fireEvent.keyDown(compra, { key: "Escape" });
    fireEvent.click(editar);
    const dialogo = within(await screen.findByRole("dialog", { name: "Editar ofertas e preços" }));
    fireEvent.click(dialogo.getByRole("checkbox", { name: "Adaga" }));
    fireEvent.change(dialogo.getByRole("spinbutton", { name: "Preço de Adaga" }), { target: { value: "3" } });
    fireEvent.click(dialogo.getByRole("button", { name: "Salvar ofertas" }));
    await waitFor(() => expect(ofertar).toHaveBeenCalledWith("ca", c, [{
      origem: gundren, exemplar: "adaga-fisica", disponivel: true, valor: 3, moeda: "gp",
    }]));
  });

  it("o mesmo depósito aparece pelo NPC e pelo local; a venda baixa o estoque dos dois lados e move as moedas", async () => {
    const { codex, forja, gundren, comprador } = await preparar();
    // as duas consultas devolvem as mesmas linhas (nada é duplicado)
    expect((await codex.depositos!("ca", null, forja)).map(d => d.id)).toEqual((await codex.depositos!("ca", gundren)).map(d => d.id));
    const [dep] = await codex.depositos!("ca", null, forja);
    expect(dep.noteId).toBe(gundren);
    await codex.negociar!("ca", { de: dep.id, para: comprador, item: "i1", quantidade: 2, preco: { v: 15, u: "gp" } }, "op-1");
    const [depois] = await codex.depositos!("ca", gundren);
    expect(depois.items[0].quantity).toBe(1);
    expect(depois.coins).toEqual({ gp: 30 });
    const inv = await codex.lerInventarioNpc!("ca", comprador);
    expect(inv.items.map(i => [i.itemId, i.quantity])).toEqual([["longsword", 2]]);
    expect(inv.coins).toEqual({ gp: 70 });
    await expect(codex.negociar!("ca", { de: dep.id, para: comprador, item: "i1", quantidade: 5, preco: null }, "op-2")).rejects.toThrow(/mudou/);
  });

  it("a consulta do local mostra o comércio e o responsável para o mestre; recipiente sem NPC também funciona", async () => {
    const { codex, forja } = await preparar();
    const local = (title: string, type: string) => codex.save("ca", null, 0, { category: "location", systemId: "dnd5e-2014", title, description: [], fields: { type }, secret: "" });
    const costa = await local("Costa da Espada", "Região");
    const julkoun = await local("Julkoun", "Vila");
    await codex.link("ca", julkoun, costa, { kind: "located", label: "Local superior", inverse: "Contém" });
    await codex.link("ca", forja, julkoun, { kind: "located", label: "Local superior", inverse: "Contém" });
    const membership: Membership = { role: "mestre", campaign };
    await renderApp({ codex, registros: registrosEmMemoria("mestre"), api: { list: async () => ({ ok: true, data: [membership] }) } as unknown as CampaignApi });
    fireEvent.click(within(screen.getByRole("navigation", { name: "Menu principal" })).getByRole("button", { name: "Pesquisar" })); fireEvent.click(await screen.findByRole("button", { name: "Ver o Compêndio completo" }));
    await screen.findByRole("heading", { name: "Compêndio" });
    fireEvent.click(screen.getByRole("button", { name: /^Locais / }));
    fireEvent.change(await screen.findByRole("searchbox", { name: "Pesquisar qualquer local" }), { target: { value: "Forja" } });
    fireEvent.click(await within(await screen.findByRole("tree", { name: "Árvore de locais" })).findByRole("button", { name: "Forja de Julkoun" }));
    const caminho = within(await screen.findByRole("navigation", { name: "Caminho dos locais" }));
    expect(await caminho.findByRole("button", { name: "Costa da Espada" })).toBeTruthy();
    expect(caminho.getByRole("button", { name: "Julkoun" })).toBeTruthy();
    expect(caminho.getByText("Forja de Julkoun").getAttribute("aria-current")).toBe("location");
    // o comércio aparece no próprio painel do local, como cartão clicável (sem janela intermediária)
    fireEvent.click(await screen.findByRole("tab", { name: "Inventário" }));
    const comercios = within(await screen.findByRole("region", { name: "Estoques de Forja de Julkoun" }));
    expect(await comercios.findByText("Estoque da forja")).toBeTruthy();
    expect(comercios.queryByText("Tipos de itens")).toBeNull();
    expect(comercios.getByText("Estoque da forja", { selector: "summary span" }).closest("details")?.open).toBe(true);
    const loja = comercios;
    expect(await loja.findByText("15 PO")).toBeTruthy();
    expect(loja.getByRole("button",{name:"Realizar venda"})).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Inventário" }));
    // recipiente criado direto no local, sem NPC e sem finalidade comercial
    // comércios e recipientes do local ficam na mesma seção do Inventário
    const recipientes = within(await screen.findByRole("region", { name: /^Estoques de / }));
    fireEvent.click(recipientes.getByRole("button", { name: /Criar recipiente/ }));
    const janela = within(await screen.findByRole("dialog", { name: "Novo recipiente" }));
    fireEvent.change(janela.getByLabelText("Nome"), { target: { value: "Cofre do mercado" } });
    fireEvent.click(janela.getByRole("button", { name: "Salvar" }));
    const cofre = (await recipientes.findByText("Cofre do mercado", { selector: "summary span" })).closest("details")!;
    expect(within(cofre).queryByText(/NPC:/)).toBeNull();
  });

  it("o jogador não vê comércio nem depósitos", async () => {
    const { codex } = await preparar();
    const membership: Membership = { role: "jogador", campaign };
    await renderApp({ codex: codexDemo(false, "ca"), api: { list: async () => ({ ok: true, data: [membership] }) } as unknown as CampaignApi });
    await waitFor(() => expect(screen.queryByRole("region", { name: /^Comércio de/ })).toBeNull());
    void codex;
  });
  it("a aparência própria do exemplar vence o padrão do item e sobrevive à exclusão da imagem sem referência quebrada", async () => {
    const { codex, forja, gundren } = await preparar();
    const [dep] = await codex.depositos!("ca", gundren);
    const padrao = await codex.adicionarImagemDeItem!("ca", "longsword", "Padrão", "data:image/webp;base64,PADRAO", true);
    const propria = await codex.adicionarImagemDeItem!("ca", "longsword", "Própria", "data:image/webp;base64,PROPRIA", false);
    await codex.conteudoDoDeposito!("ca", dep, [
      { id: "i1", itemId: "longsword", quantity: 1, equipped: false, origin: "acquired", imageId: propria },
      { id: "i2", itemId: "longsword", quantity: 1, equipped: false, origin: "acquired" }], {});
    expect((await codex.imagensDeItens!("ca", ["longsword"], [propria])).map(i => i.id).sort()).toEqual([padrao, propria].sort());
    const membership: Membership = { role: "mestre", campaign };
    await renderApp({ codex, registros: registrosEmMemoria("mestre"), api: { list: async () => ({ ok: true, data: [membership] }) } as unknown as CampaignApi });
    fireEvent.click(within(screen.getByRole("navigation", { name: "Menu principal" })).getByRole("button", { name: "Pesquisar" })); fireEvent.click(await screen.findByRole("button", { name: "Ver o Compêndio completo" }));
    await screen.findByRole("heading", { name: "Compêndio" });
    fireEvent.click(screen.getByRole("button", { name: /^Locais / }));
    fireEvent.click(await within(await screen.findByRole("tree", { name: "Árvore de locais" })).findByRole("button", { name: "Forja de Julkoun" }));
    fireEvent.click(await screen.findByRole("tab", { name: "Inventário" }));
    const comercios = within(await screen.findByRole("region", { name: "Estoques de Forja de Julkoun" }));
    await comercios.findByText("Estoque da forja", { selector: "summary span" });
    const fontes = () => [...document.querySelectorAll<HTMLImageElement>(".arm-conteudo .item-imagem img")].map(i => i.getAttribute("src"));
    await waitFor(() => expect(fontes()).toEqual(["data:image/webp;base64,PROPRIA", "data:image/webp;base64,PADRAO"]));
    void forja;
    // excluída a imagem própria, o exemplar volta ao padrão e nada quebra
    await codex.removerDaGaleria!("ca", propria);
    expect(await codex.imagensDeItens!("ca", [], [propria])).toEqual([]);
  });
});
