// @vitest-environment jsdom
// Comércios e recipientes: um registro independente, com NPC e local opcionais, lido pelos dois lados (NPC e local) e coletado nos encontros.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderApp, me, memoryStorage } from "../testUtils";
import { activeKey } from "../CampaignsContext";
import type { CampaignApi, Membership } from "../campaigns";
import { codexDemo } from "../dev/codexDemo";
import type { EdicaoConhecimento } from "../compendio/conhecimento";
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

const dados = (category: "npc" | "location", title: string): EdicaoConhecimento => ({ category, systemId: "dnd5e-2014", title, description: [], fields: {}, secret: "" });

describe("comércios e recipientes independentes", () => {
  it("o comércio pode existir sem NPC e sem local, e ser ligado e desligado depois; NPC e local leem as mesmas linhas", async () => {
    const codex = codexDemo(true, "ca");
    const forja = await codex.save("ca", null, 0, dados("location", "Forja"));
    const gundren = await codex.save("ca", null, 0, dados("npc", "Gundren"));
    await codex.salvarDeposito!("ca", null, null, { nome: "Banca do mercado", tipo: "estoque", local: null });          // sem NPC e sem local
    await codex.salvarDeposito!("ca", null, gundren, { nome: "Ferraria", tipo: "estoque", local: null });             // só NPC
    await codex.salvarDeposito!("ca", null, null, { nome: "Armazém", tipo: "estoque", local: forja });                  // só local
    await codex.salvarDeposito!("ca", null, gundren, { nome: "Segundo balcão", tipo: "estoque", local: forja });        // vários no mesmo local e no mesmo NPC
    expect((await codex.todosOsDepositos!("ca")).map(d => d.name).sort()).toEqual(["Armazém", "Banca do mercado", "Ferraria", "Segundo balcão"]);
    expect((await codex.depositos!("ca", gundren)).map(d => d.name).sort()).toEqual(["Ferraria", "Segundo balcão"]);
    expect((await codex.depositos!("ca", null, forja)).map(d => d.name).sort()).toEqual(["Armazém", "Segundo balcão"]);
    const banca = (await codex.todosOsDepositos!("ca")).find(d => d.name === "Banca do mercado")!;
    await codex.vincularDeposito!("ca", banca.id, gundren, forja);                                                      // liga aos dois
    expect((await codex.depositos!("ca", null, forja)).map(d => d.name)).toContain("Banca do mercado");
    await codex.vincularDeposito!("ca", banca.id, null, forja);                                                         // desliga o NPC
    expect((await codex.depositos!("ca", gundren)).map(d => d.name)).not.toContain("Banca do mercado");
    expect((await codex.depositos!("ca", null, forja)).map(d => d.name)).toContain("Banca do mercado");
  });

  it("recipiente em encontro: sem o encontro salvo na campanha nada é retirado do recipiente (a transação completa é a da 0040)", async () => {
    const codex = codexDemo(true, "ca");
    await codex.salvarDeposito!("ca", null, null, { nome: "Baú da cripta", tipo: "deposito", local: null });
    const [bau] = await codex.todosOsDepositos!("ca");
    await codex.conteudoDoDeposito!("ca", bau, [{ id: "a", itemId: "longsword", quantity: 2, equipped: false, origin: "acquired" }], {});
    // sem encontro salvo na campanha, nada é retirado
    await expect(codex.coletarDoDeposito!("ca", bau.id, { item: "a" }, 1, "op-1", { id: "e1", versao: 1, nome: "Espada" })).rejects.toThrow(/não está salvo/);
    expect((await codex.todosOsDepositos!("ca"))[0].items[0].quantity).toBe(2);
  });

  it("o NPC sem comércio tem uma opção discreta no Inventário; criar o primeiro faz surgir a aba Comércio, que abre direto nas mercadorias", async () => {
    const codex = codexDemo(true, "ca");
    await codex.save("ca", null, 0, dados("npc", "Gundren"));
    const membership: Membership = { role: "mestre", campaign };
    await renderApp({ codex, registros: registrosEmMemoria("mestre"), api: { list: async () => ({ ok: true, data: [membership] }) } as unknown as CampaignApi });
    fireEvent.click(within(screen.getByRole("navigation", { name: "Menu principal" })).getByRole("button", { name: "Personagens" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Gundren/ }));
    const abas = within(await screen.findByRole("navigation", { name: /Páginas de Gundren/ }));
    expect(abas.getAllByRole("button").map(t => t.textContent)).toEqual(["Identidade", "Ficha", "Inventário"]);   // sem aba vazia permanente
    fireEvent.click(abas.getByRole("button", { name: "Inventário" }));
    fireEvent.click(await screen.findByRole("button", { name: "Criar comércio" }));
    const janela = within(await screen.findByRole("dialog", { name: "Novo comércio" }));
    fireEvent.change(janela.getByLabelText("Nome"), { target: { value: "Ferraria de Gundren" } });
    fireEvent.click(janela.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(within(screen.getByRole("navigation", { name: /Páginas de Gundren/ })).getAllByRole("button").map(t => t.textContent)).toEqual(["Identidade", "Ficha", "Inventário", "Comércio"]));
    fireEvent.click(screen.getByRole("button", { name: "Comércio" }));
    // um comércio só: as mercadorias já estão à vista, sem cartão para clicar nem seção para expandir
    const loja = within(await screen.findByRole("region", { name: "Comércio de Gundren" }));
    expect(loja.getByText(/Nenhuma mercadoria/)).toBeTruthy();
    expect(loja.getByRole("button", { name: "Adicionar item" })).toBeTruthy();
    expect(loja.getByRole("button", { name: "Comprar itens" })).toBeTruthy();
    expect(loja.getByText(/NPC: Gundren/)).toBeTruthy();
  });
});
