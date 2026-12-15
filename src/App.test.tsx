// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { storageKey } from "./persistence";
import { memoryStorage, me, renderApp } from "./testUtils";

// Painel de teste: a navegação por abas é testada com um botão de link de conteúdo (os painéis reais têm testes próprios).
vi.mock("./Panel", () => ({ Panel: ({ kind, entity, onOpenContent }: { kind: string; entity: string; onOpenContent: (s: { kind: string; ref: string; title: string }) => void }) =>
  <div><h1>{entity.charAt(0).toUpperCase() + entity.slice(1)}</h1><span>{kind}:{entity}</span><button onClick={() => onOpenContent({ kind: "ficha", ref: "lydia", title: "Ficha: Lydia" })}>Abrir Ficha: Lydia</button></div> }));

let mobile = false;
beforeEach(() => {
  vi.stubGlobal("localStorage", memoryStorage());
  mobile = false;
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: mobile && q.includes("max-width"), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(cleanup);

const nav = (name: string) => within(screen.getByRole("navigation", { name: "Menu principal" })).getByRole("button", { name });
const more = (name: string) => fireEvent.click(nav(name), { ctrlKey: true });   // Ctrl+clique: nova aba interna
const tabNames = () => [...document.querySelectorAll(".flexlayout__tabset_tabbar_inner .flexlayout__tab_button_content")].map(e => e.textContent);
const key = storageKey({ user: me.id, campaign: "nenhuma", device: "navegador" });
const saved = () => JSON.parse(localStorage.getItem(key)!);

describe("workspace (interface)", () => {
  it("Ctrl+clique abre seções no painel lateral, sem substituir a página nem criar abas", async () => {
    await renderApp();
    more("Iniciativa");
    expect(tabNames()).toEqual(["Personagens"]);
    expect(within(await screen.findByRole("complementary", { name: "Painel de consulta" })).getByText("secao:iniciativa")).toBeTruthy();
  });

  it("link de conteúdo troca a página da área principal; Ctrl+clique no menu vai para o painel", async () => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(() => ({ x: 0, y: 0, left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600, toJSON() {} }) as DOMRect);   // o jsdom não mede; sem isso o FlexLayout não desenha o conteúdo
    await renderApp();
    fireEvent.click(await screen.findByRole("button", { name: "Abrir Ficha: Lydia" }));
    expect(tabNames()).toEqual(["Ficha: Lydia"]);
    const tabsSaved = saved().layout.children.flatMap((g: { children: { id: string }[] }) => g.children);
    expect(tabsSaved.map((t: { id: string }) => t.id)).toEqual(["secao:personagens"]);   // o layout guarda a aba única (a página atual vai no histórico dela)
  });

  it("restaura a página aberta ao montar de novo; abas salvas antes viram uma só", async () => {
    const first = await renderApp();
    fireEvent.click(nav("Compêndio"));
    first.unmount();
    await renderApp();
    expect(tabNames()).toEqual(["Compêndio"]);
  });

  it("recupera layout salvo corrompido sem quebrar a tela", async () => {
    localStorage.setItem(key, "{lixo");
    await renderApp();
    expect(tabNames()).toEqual(["Personagens"]);
  });

  it("celular: usa a visão simples (sem FlexLayout e sem abas), abre pelo menu e volta pelo histórico", async () => {
    mobile = true;
    await renderApp();
    expect(document.querySelector(".flexlayout__layout")).toBeNull();
    expect(screen.queryByRole("tablist")).toBeNull();                                            // sem abas nem colunas no celular
    expect(document.querySelector(".mobile-simple")).toBeTruthy();
    fireEvent.click(within(screen.getByRole("navigation", { name: "Navegação mobile" })).getByRole("button", { name: "Menu" }));
    fireEvent.click(within(await screen.findByRole("region", { name: "Menu de navegação" })).getByRole("button", { name: "Perfil" }));
    expect(await screen.findByRole("heading", { name: "Perfil" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));                             // histórico próprio (botão Voltar)
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Perfil" })).toBeNull());
    expect(screen.queryByRole("button", { name: "Voltar" })).toBeNull();   // voltou à tela inicial
    expect(screen.queryByRole("tablist")).toBeNull();
  });
});
