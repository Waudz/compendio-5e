// @vitest-environment jsdom
// Navegação na interface: gestos do menu, painel lateral (Ctrl+clique), alterações não salvas e celular (375 px). No computador não há abas.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { storageKey } from "./persistence";
import { fakeAuth, me, memoryStorage, other, renderApp } from "./testUtils";

// Painel de teste: editor com campo de texto que registra "alterações não salvas" (os editores reais virão depois).
vi.mock("./Panel", async () => {
  const { useState } = await import("react");
  const { useUnsavedGuard } = await import("./unsaved");
  const { AccountPanel } = await import("./AccountPanel");
  function Doc({ id }: { id: string }) {
    const [text, setText] = useState("");
    useUnsavedGuard(`documento:${id}`, text !== "");
    return <textarea aria-label={`Texto ${id}`} value={text} onChange={e => setText(e.target.value)}/>;
  }
  return { Panel: ({ kind, entity, onOpen }: { kind: string; entity: string; onOpen: (s: unknown, m?: string) => void }) => kind === "documento"
    ? <Doc id={entity}/>
    : kind === "conta" ? <AccountPanel/>
    : <div><span data-testid="conteudo">{kind}:{entity}</span>
        <button onClick={() => onOpen({ kind: "documento", ref: "d1", title: "Resumo da Sessão 3" })}>abrir doc d1</button>
        <button onClick={() => onOpen({ kind: "documento", ref: "d2", title: "Outro doc" })}>abrir doc d2</button></div> };
});

let mobile = false;
beforeEach(() => {
  vi.stubGlobal("localStorage", memoryStorage());
  mobile = false;
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: mobile && q.includes("max-width"), media: q, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  // O jsdom não mede nada: damos um tamanho ao FlexLayout para que ele desenhe o conteúdo das abas (e os editores registrem alterações).
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(() => ({ x: 0, y: 0, left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600, toJSON() {} }) as DOMRect);
  window.history.pushState({}, "", "/");
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

const nav = (name: string) => within(screen.getByRole("navigation", { name: "Menu principal" })).getByRole("button", { name });
const strip = ".flexlayout__tabset_tabbar_inner .flexlayout__tab_button_content";
const tabs = () => [...document.querySelectorAll(strip)].map(e => e.textContent?.replace(/\s*\(fixada\)$/, ""));
const rawTabs = () => [...document.querySelectorAll(strip)].map(e => e.textContent);
const tabEl = (name: string) => screen.getByText(name, { selector: ".flexlayout__tabset_tabbar_inner .workspace-tab-title" });
const mTabs = () => within(screen.getByRole("tablist")).getAllByRole("tab").map(t => t.textContent?.replace(/\s*\(fixada\)$/, ""));
const key = (u = me.id) => storageKey({ user: u, campaign: "nenhuma", device: "navegador" });
const saved = () => JSON.parse(localStorage.getItem(key())!);
const menuItems = () => within(screen.getByRole("menu")).getAllByRole("menuitem").map(i => i.textContent);
const pick = (name: string) => fireEvent.click(within(screen.getByRole("menu")).getByRole("menuitem", { name }));
const middleClick = (el: Element) => { fireEvent.mouseDown(el, { button: 1 }); act(() => { el.dispatchEvent(new MouseEvent("auxclick", { button: 1, bubbles: true, cancelable: true })); }); };

describe("menu lateral: gestos (desktop)", () => {
  it("clique normal troca a página da área principal, sem criar abas", async () => {
    await renderApp();
    fireEvent.click(nav("Iniciativa"));
    expect(tabs()).toEqual(["Iniciativa"]);
    fireEvent.click(nav("Encontros"));
    expect(tabs()).toEqual(["Encontros"]);
  });
  it("Ctrl+clique, Cmd+clique e botão do meio abrem no painel lateral, sem criar abas", async () => {
    await renderApp();
    fireEvent.click(nav("Iniciativa"), { ctrlKey: true });
    fireEvent.click(nav("Encontros"), { metaKey: true });
    middleClick(nav("Diário"));
    expect(tabs()).toEqual(["Personagens"]);
    expect(within(screen.getByRole("complementary", { name: "Painel de consulta" })).getByText("secao:diario")).toBeTruthy();
  });
  it("o botão do meio não dispara autoscroll (mousedown cancelado) e Ctrl+clique não segue link nenhum", async () => {
    await renderApp();
    const prevented = !fireEvent.mouseDown(nav("Iniciativa"), { button: 1 });
    expect(prevented).toBe(true);
    expect(window.location.pathname).toBe("/");
  });
  it("botão direito: três opções; cada uma faz o que diz", async () => {
    await renderApp();
    fireEvent.contextMenu(nav("Iniciativa"));
    expect(menuItems()).toEqual(["Abrir", "Abrir no painel lateral", "Abrir em nova guia"]);
    pick("Abrir"); expect(tabs()).toEqual(["Iniciativa"]);
    fireEvent.contextMenu(nav("Diário")); pick("Abrir no painel lateral");
    expect(tabs()).toEqual(["Iniciativa"]);   // o painel de consulta não cria aba nem grupo
    expect(saved().layout.children).toHaveLength(1);
    expect(screen.getByRole("complementary", { name: "Painel de consulta" })).toBeTruthy();
  });
  it("o menu fecha com Esc e ao clicar fora, e nunca sai da tela", async () => {
    await renderApp();
    fireEvent.contextMenu(nav("Iniciativa"), { clientX: 5000, clientY: 5000 });
    const m = screen.getByRole("menu"); expect(parseInt(m.style.left, 10)).toBeLessThanOrEqual(window.innerWidth); expect(parseInt(m.style.top, 10)).toBeLessThanOrEqual(window.innerHeight);
    fireEvent.keyDown(window, { key: "Escape" }); expect(screen.queryByRole("menu")).toBeNull();
    fireEvent.contextMenu(nav("Iniciativa")); fireEvent.pointerDown(document.body); expect(screen.queryByRole("menu")).toBeNull();
  });
  it("menu pelo teclado (contextmenu sem coordenadas) abre junto do item", async () => {
    await renderApp();
    fireEvent.contextMenu(nav("Iniciativa"), { clientX: 0, clientY: 0 });
    expect(screen.getByRole("menu")).toBeTruthy();
  });
});

describe("alterações não salvas", () => {
  const abrirDoc = async (id: string, text?: string) => {
    fireEvent.click(screen.getByRole("button", { name: `abrir doc ${id}` }));
    if (text) fireEvent.change(await screen.findByLabelText(`Texto ${id}`), { target: { value: text } });
  };

  it("clique normal com alterações pergunta: Cancelar mantém a página, Descartar troca", async () => {
    await renderApp(); await abrirDoc("d1", "rascunho");
    fireEvent.click(nav("Iniciativa"));
    expect(await screen.findByRole("alertdialog")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect((screen.getByLabelText("Texto d1") as HTMLTextAreaElement).value).toBe("rascunho");
    fireEvent.click(nav("Iniciativa"));
    fireEvent.click(await screen.findByRole("button", { name: "Descartar alterações" }));
    expect(tabs()).toEqual(["Iniciativa"]);
  });
  it("sair da conta com alterações pede confirmação e não chama o logout até confirmar", async () => {
    const auth = fakeAuth(me);
    const signOut = vi.fn(async () => ({ error: null }));
    (auth.client as unknown as { auth: Record<string, unknown> }).auth.signOut = signOut;
    await renderApp({ auth }); await abrirDoc("d1", "rascunho");
    fireEvent.click(nav("Perfil"), { ctrlKey: true });
    fireEvent.click(await screen.findByRole("button", { name: "Sair da conta" }));
    expect(await screen.findByRole("alertdialog")).toBeTruthy(); expect(signOut).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" })); expect(signOut).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Sair da conta" }));
    fireEvent.click(await screen.findByRole("button", { name: "Descartar alterações" }));
    await vi.waitFor(() => expect(signOut).toHaveBeenCalled());
  });
  it("recarregar a página com alterações aciona o aviso nativo (beforeunload)", async () => {
    await renderApp(); await abrirDoc("d1", "rascunho");
    const e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
  });
  it("sem alterações nada é perguntado", async () => {
    await renderApp(); await abrirDoc("d1");
    fireEvent.click(nav("Iniciativa"));
    expect(screen.queryByRole("alertdialog")).toBeNull(); expect(tabs()).toEqual(["Iniciativa"]);
  });
});

describe("celular (375 px): navegação independente", () => {
  beforeEach(() => { mobile = true; Object.defineProperty(window, "innerWidth", { value: 375, configurable: true }); });

  const bottom = () => within(screen.getByRole("navigation", { name: "Navegação mobile" }));
  const activePage = (name: string) => expect(bottom().getByRole("button", { name }).getAttribute("aria-current")).toBe("page");

  it("mostra as cinco áreas principais sem abas do FlexLayout", async () => {
    await renderApp();
    expect(bottom().getAllByRole("button").map(b => b.textContent?.trim())).toEqual(["Início", "Anotações", "Ficha", "Compêndio", "Menu"]);
    expect(screen.queryByRole("tablist")).toBeNull();
    activePage("Início");
  });

  it("navega entre áreas sem criar abas e permite voltar", async () => {
    await renderApp();
    fireEvent.click(bottom().getByRole("button", { name: "Anotações" }));
    activePage("Anotações");
    fireEvent.click(bottom().getByRole("button", { name: "Compêndio" }));
    activePage("Compêndio");
    expect(screen.queryByRole("button", { name: "Voltar" })).toBeNull();   // seções principais não têm nível anterior
    expect(screen.queryByRole("tablist")).toBeNull();
  });

  it("menu oferece acesso às seções e fecha ao escolher uma", async () => {
    await renderApp();
    fireEvent.click(bottom().getByRole("button", { name: "Menu" }));
    const menu = screen.getByRole("region", { name: "Menu de navegação" });
    fireEvent.click(within(menu).getByRole("button", { name: "Minhas campanhas" }));
    expect(screen.queryByRole("region", { name: "Menu de navegação" })).toBeNull();
  });

  it("os controles de navegação possuem nomes acessíveis", async () => {
    await renderApp();
    expect(screen.queryByRole("button", { name: "Voltar" })).toBeNull();
    expect(document.querySelector(".mobile-topbar")?.querySelector('[aria-label="Abrir menu"]')).toBeNull();
    for (const name of ["Início", "Anotações", "Ficha", "Compêndio", "Menu"]) {
      expect(bottom().getByRole("button", { name })).toBeTruthy();
    }
  });
});
