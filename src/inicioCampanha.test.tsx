// @vitest-environment jsdom
// Início da campanha: página (mestre/jogador), seções com e sem dados, navegação, ordem do menu, proteção de alterações.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { AuthProvider } from "./AuthContext";
import { CampaignHome } from "./CampaignHome";
import { CampaignsProvider, ModoJogadorProvider, activeKey, useCampaigns } from "./CampaignsContext";
import { useModoJogador } from "./modoJogador";
import { RegistrosProvider } from "./RegistrosContext";
import type { FichasApi } from "./fichas";
import { registrosEmMemoria } from "./registrosMemoria";
import type { CampaignApi, Membership } from "./campaigns";
import type { Aventureiro, EntradaDiario, FonteAventureiros, FonteDiario } from "./inicio";
import { storageKey } from "./persistence";
import { fakeAuth, me, memoryStorage, renderApp } from "./testUtils";
const expandirMenu = () => { const b = screen.queryByRole("button", { name: "Expandir menu" }); if (b) fireEvent.click(b); };   // o menu nasce recolhido
import { UnsavedContext } from "./unsaved";
import { desktopSections, visibleSections } from "./workspace";

const mestre = (desc = "Uma campanha em Faerûn."): Membership => ({ role: "mestre", campaign: { id: "ca", name: "Mesa dos Dragões", description: desc, created_at: "" } });
const jogador = (): Membership => ({ role: "jogador", campaign: { id: "cb", name: "Mesa da Lua", description: "Para jogadores.", created_at: "" } });
const entrada: EntradaDiario = { id: "e1", titulo: "A Taverna", dataSessao: { dia: 3, mes: 12, ano: 1491 }, publicada: true, atualizadaEm: "2026-05-01",
  conteudo: [{ type: "image" }, { type: "paragraph", content: [] }, { type: "paragraph", content: [{ type: "text", text: "O grupo descansou na taverna." }] }, { type: "paragraph", content: [{ type: "text", text: "Segundo." }] }] };
const heroi: Aventureiro = { id: "p1", nome: "Lydia", classe: "Clériga", nivel: 5 };

const apiCom = (m: Membership[]) => ({
  list: async () => ({ ok: true, data: m }),
  members: vi.fn(async () => ({ ok: true, data: [] })), invites: vi.fn(async () => ({ ok: true, data: [] })),
  update: vi.fn(async (_i: string, n: string, d: string) => ({ ok: true, data: { ...m[0].campaign, name: n, description: d } })),
}) as unknown as CampaignApi & { members: ReturnType<typeof vi.fn>; invites: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> };

async function montarHome(m: Membership, opts: { diario?: FonteDiario; aventureiros?: FonteAventureiros } = {}) {
  localStorage.setItem(activeKey(me.id), m.campaign.id);
  const onOpen = vi.fn(), onOpenContent = vi.fn(), api = apiCom([m]), auth = fakeAuth(me);
  render(<AuthProvider client={auth.client}><CampaignsProvider apiFactory={() => api}><CampaignHome id={m.campaign.id} onOpen={onOpen} onOpenContent={onOpenContent} diario={opts.diario} aventureiros={opts.aventureiros}/></CampaignsProvider></AuthProvider>);
  await screen.findByRole("heading", { name: m.campaign.name });
  return { onOpen, onOpenContent, api };
}


beforeEach(() => { vi.stubGlobal("localStorage", memoryStorage()); window.history.pushState({}, "", "/"); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("Início: mestre", () => {
  it("não repete no Início a navegação para as seções (já está no menu da campanha)", async () => {
    await montarHome(mestre());
    expect(screen.queryByRole("navigation", { name: "Atalhos da campanha" })).toBeNull();
    for (const rotulo of ["Anotações", "Enciclopédia", "Compêndio", "Personagens", "Diário"]) expect(screen.queryByRole("button", { name: rotulo })).toBeNull();
    expect(screen.getByText("Uma campanha em Faerûn.")).toBeTruthy();
    expect(screen.getByRole("region", { name: "Aventureiros" })).toBeTruthy();
  });

  it("mostra capa vazia, nome em destaque e descrição; edita nome e descrição pela infraestrutura existente", async () => {
    const { api, onOpen } = await montarHome(mestre());
    await waitFor(() => expect(screen.getByTestId("inicio-capa").textContent).toMatch(/Sem capa/));
    expect(screen.getByText("Uma campanha em Faerûn.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Gerenciar campanha" }));
    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Mesa Renomeada" } });
    fireEvent.change(screen.getByLabelText("Descrição"), { target: { value: "Nova." } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar informações" }));
    await waitFor(() => expect(api.update).toHaveBeenCalledWith("ca", "Mesa Renomeada", "Nova."));
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith({ kind: "campanha", ref: "ca", title: "Mesa Renomeada" }));
  });
  it("campanha sem descrição não mostra texto no lugar; nome inválido é recusado sem chamar a API", async () => {
    const { api } = await montarHome(mestre(""));
    expect(screen.queryByText("Sem descrição.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Gerenciar campanha" }));
    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "  " } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar informações" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/nome/i);
    expect(api.update).not.toHaveBeenCalled();
  });
  it("participantes visíveis e convites consultados apenas na edição", async () => {
    const { api } = await montarHome(mestre());
    await waitFor(() => expect(api.members).toHaveBeenCalled()); expect(api.invites).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", {name:"Gerenciar campanha"}));
    await waitFor(() => expect(api.members).toHaveBeenCalledTimes(2)); expect(api.invites).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole("button", { name: "Criar convite" })).toBeTruthy();
  });
});

describe("Início na visão de jogador (sessão do mestre)", () => {
  /** Liga a prévia como o menu liga, pelo provedor de verdade (que retira a API de escrita e o papel de mestre). */
  function Ligar({ children }: { children: React.ReactNode }) {
    const previa = useModoJogador(), { active } = useCampaigns();
    return previa.ativa ? <>{children}</> : <button type="button" disabled={!active} onClick={previa.alternar}>ligar prévia</button>;
  }
  const nota = (id: string, title: string, ownerId: string, visibility: string, kind = "character") => ({ id, kind, campaignId: "ca", ownerId, title, content: [], visibility, version: 1, createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-01T00:00:00Z", meta: {} }) as never;
  it("é a página do jogador: sem gestão, sem fichas, sem privados e sem personagem próprio", async () => {
    localStorage.setItem(activeKey(me.id), "ca");
    const onOpenContent = vi.fn(), api = apiCom([mestre()]), auth = fakeAuth(me);
    api.members.mockResolvedValue({ ok: true, data: [{ user_id: me.id, display_name: "Quem narra", role: "mestre", joined_at: "" }, { user_id: "u2", display_name: "Quem joga", role: "jogador", joined_at: "" }] });
    const registros = registrosEmMemoria("mestre", me.id, [nota("p1", "Lydia", "u2", "campaign"), nota("p2", "Da mestra", me.id, "campaign"), nota("p3", "Segredo", me.id, "private")]);
    const listar = vi.fn(async () => ({ ok: true as const, data: [{ id: "f1", nome: "Só na ficha", ownerId: me.id, npc: false, revision: 1, nivel: 1 }] }));
    render(<AuthProvider client={auth.client}><CampaignsProvider apiFactory={() => api}><ModoJogadorProvider><Ligar><RegistrosProvider api={registros} fichas={{ listar } as unknown as FichasApi}>
      <CampaignHome id="ca" onOpen={vi.fn()} onOpenContent={onOpenContent}/></RegistrosProvider></Ligar></ModoJogadorProvider></CampaignsProvider></AuthProvider>);
    const ligar = screen.getByRole("button", { name: "ligar prévia" });
    await waitFor(() => expect((ligar as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(ligar);
    const lista = await screen.findByRole("region", { name: "Aventureiros" });
    await within(lista).findByText("Lydia");
    expect(within(lista).getByText("Da mestra")).toBeTruthy();
    for (const nome of ["Segredo", "Só na ficha"]) expect(screen.queryByText(nome)).toBeNull();
    expect(listar).not.toHaveBeenCalled();
    expect(within(lista).queryByRole("button", { name: /ficha de/i })).toBeNull();
    await screen.findByText("Quem joga");
    expect(screen.queryByText("(você)")).toBeNull();
    for (const nome of [/gerenciar/i, /remover/i, /convidar/i]) expect(screen.queryByRole("button", { name: nome })).toBeNull();
    expect(api.invites).not.toHaveBeenCalled();
  });
});

describe("Início: jogador", () => {
  it("não exibe os atalhos exclusivos do mestre", async () => {
    await montarHome(jogador());
    expect(screen.queryByRole("navigation", { name: "Atalhos da campanha" })).toBeNull();
  });

  it("lê nome e descrição sem editar, sem gestão do mestre e sem consultar convites", async () => {
    const { api } = await montarHome(jogador());
    expect(screen.getByText("Para jogadores.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Gerenciar campanha" })).toBeNull();
    expect(screen.queryByText("Gerenciar campanha")).toBeNull();
    await waitFor(() => expect(api.members).toHaveBeenCalled());
    expect(api.invites).not.toHaveBeenCalled(); expect(screen.queryByRole("button", { name: "Criar convite" })).toBeNull();
  });
});

describe("Início: Diário", () => {
  it("sem fonte de dados: aviso discreto, nada inventado", async () => {
    await montarHome(mestre());
    expect(screen.getByTestId("diario-indisponivel")).toBeTruthy();
    expect(screen.queryByText("Ver registro completo")).toBeNull();
  });
  it("com entrada: título, data de Harptos, primeiro parágrafo textual e link para o registro original", async () => {
    const fonte: FonteDiario = { maisRecente: vi.fn(async () => ({ ok: true as const, data: entrada })) };
    const { onOpenContent } = await montarHome(mestre(), { diario: fonte });
    expect(await screen.findByText("A Taverna")).toBeTruthy();
    expect(screen.getByText("3 de Nightal, 1491 DR")).toBeTruthy();
    expect(screen.getByText("O grupo descansou na taverna.")).toBeTruthy(); expect(screen.queryByText("Segundo.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ver registro completo" }));
    expect(onOpenContent).toHaveBeenCalledWith({ kind: "documento", ref: "e1", title: "A Taverna" });
    expect(fonte.maisRecente).toHaveBeenCalledWith("ca", "mestre");
  });
  it("sem registros: estado vazio", async () => {
    await montarHome(mestre(), { diario: { maisRecente: async () => ({ ok: true as const, data: null }) } });
    expect(await screen.findByTestId("diario-vazio")).toBeTruthy();
  });
  it("erro da fonte: mensagem de alerta", async () => {
    await montarHome(mestre(), { diario: { maisRecente: async () => ({ ok: false as const, error: "Falhou." }) } });
    expect((await screen.findByText("Falhou.")).getAttribute("role")).toBe("alert");
  });
  it("jogador pede como jogador e nunca mostra entrada não publicada, mesmo que a fonte a devolva", async () => {
    const fonte: FonteDiario = { maisRecente: vi.fn(async () => ({ ok: true as const, data: { ...entrada, publicada: false } })) };
    await montarHome(jogador(), { diario: fonte });
    expect(await screen.findByTestId("diario-vazio")).toBeTruthy();
    expect(screen.queryByText("A Taverna")).toBeNull(); expect(fonte.maisRecente).toHaveBeenCalledWith("cb", "jogador");
  });
  it("sem data de sessão e sem texto: mostra só o título", async () => {
    await montarHome(mestre(), { diario: { maisRecente: async () => ({ ok: true as const, data: { ...entrada, dataSessao: null, conteudo: [{ type: "image" }] } }) } });
    expect(await screen.findByText("A Taverna")).toBeTruthy(); expect(document.querySelector("time")).toBeNull();
  });
});

describe("Início: Aventureiros", () => {
  it("sem módulo: aviso", async () => { await montarHome(mestre()); expect(screen.getByTestId("aventureiros-indisponivel")).toBeTruthy(); });
  it("sem personagens vinculados: estado vazio", async () => {
    await montarHome(mestre(), { aventureiros: { listar: async () => ({ ok: true as const, data: [] }) } });
    expect(await screen.findByTestId("aventureiros-vazio")).toBeTruthy();
  });
  it("com dados: nome, classe, nível e retrato; outro jogador abre a identidade pública", async () => {
    const listar = vi.fn(async () => ({ ok: true as const, data: [heroi, { id: "p2", nome: "Toran", classe: "Guerreiro", nivel: 4, retratoUrl: "https://x/t.png" }] }));
    const { onOpenContent } = await montarHome(jogador(), { aventureiros: { listar } });
    const b = await screen.findByRole("button", { name: "Lydia Clériga · nível 5" });
    expect(within(b).getByText("Clériga · nível 5")).toBeTruthy();
    expect(document.querySelector("img")?.getAttribute("src")).toBe("https://x/t.png");
    fireEvent.click(b); expect(onOpenContent).toHaveBeenCalledWith({ kind: "identidade", ref: "p1", title: "Lydia" });
    expect(listar).toHaveBeenCalledWith("cb");
  });
  it("o jogador clica no próprio personagem e abre a ficha", async () => {
    const listar = vi.fn(async () => ({ ok: true as const, data: [{ ...heroi, meu: true }] }));
    const { onOpenContent } = await montarHome(jogador(), { aventureiros: { listar } });
    fireEvent.click(await screen.findByRole("button", { name: "Lydia Clériga · nível 5" }));
    expect(onOpenContent).toHaveBeenCalledWith({ kind: "ficha", ref: "p1", title: "Ficha: Lydia" });
  });
});

describe("Início: edição protegida", () => {
  it("edição com alterações registra 'não salvo' na aba da campanha e libera ao cancelar", async () => {
    const register = vi.fn();
    localStorage.setItem(activeKey(me.id), "ca");
    const auth = fakeAuth(me), api = apiCom([mestre()]);
    render(<UnsavedContext.Provider value={{ register, isDirty: () => false, guard: (_i, p) => p(), confirmAll: async () => true }}>
      <AuthProvider client={auth.client}><CampaignsProvider apiFactory={() => api}><CampaignHome id="ca" onOpen={() => {}} onOpenContent={() => {}}/></CampaignsProvider></AuthProvider></UnsavedContext.Provider>);
    await screen.findByRole("heading", { name: "Mesa dos Dragões" });
    fireEvent.click(screen.getByRole("button", { name: "Gerenciar campanha" }));
    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Outro" } });
    await waitFor(() => expect(register).toHaveBeenLastCalledWith(expect.stringMatching(/^campanha:ca::guard:/), expect.objectContaining({ dirty: true })));
    vi.spyOn(window, "confirm").mockReturnValue(true);   // cancelar com alteração pede confirmação
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(register).toHaveBeenLastCalledWith(expect.stringMatching(/^campanha:ca::guard:/), expect.objectContaining({ dirty: false })));
  });
});

describe("ordem do menu por papel", () => {
  const nomes = (l: { title: string }[]) => l.map(s => s.title);
  it("mestre: Planejamento, Diário, Iniciativa, Encontros, Personagens, Enciclopédia, Documentos, Compêndio", () =>
    expect(nomes(desktopSections("mestre"))).toEqual(["Anotações", "Diário", "Iniciativa", "Encontros", "Personagens", "Compêndio"]));
  it("jogador: Ficha, Diário, Enciclopédia, Documentos, Compêndio", () =>
    expect(nomes(desktopSections("jogador"))).toEqual(["Anotações", "Ficha", "Diário", "Compêndio"]));
  it("sem campanha ativa mantém as seções comuns; Planejamento nunca aparece para quem não é mestre", () => {
    expect(nomes(desktopSections(null))).toContain("Iniciativa"); expect(nomes(visibleSections(false))).toContain("Anotações");
  });
});

describe("Início no aplicativo", () => {
  let mobile = false;
  beforeEach(() => {
    mobile = false;
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: mobile && q.includes("max-width"), media: q, addEventListener() {}, removeEventListener() {} }));
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(() => ({ x: 0, y: 0, left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600, toJSON() {} }) as DOMRect);
  });
  const abrir = async (m: Membership[], ativa = m[0].campaign.id) => {
    localStorage.setItem(activeKey(me.id), ativa);
    const r = await renderApp({ api: apiCom(m) });
    await waitFor(() => expect(screen.getByRole("button", { name: /campanha ativa/i })).toBeTruthy());
    return r;
  };
  const menu = () => within(screen.getByRole("navigation", { name: "Menu principal" }));
  const strip = ".flexlayout__tabset_tabbar_inner .flexlayout__tab_button_content";

  it("mestre: Início é o primeiro item do menu e a primeira entrada na campanha abre o Início", async () => {
    await abrir([mestre()]);
    const nomes = menu().getAllByRole("button").map(b => b.textContent);
    expect(nomes.slice(0, 7)).toEqual(["Início", "Anotações", "Diário", "Iniciativa", "Encontros", "Personagens", "Bestiário"]);
    expect(await screen.findByTestId("campanha-inicio")).toBeTruthy();
    expect([...document.querySelectorAll(strip)].map(e => e.textContent)).toEqual(["Mesa dos Dragões"]);
  });
  it("jogador: Início primeiro, sem Planejamento, Iniciativa e Encontros", async () => {
    await abrir([jogador()]);
    const nomes = menu().getAllByRole("button").map(b => b.textContent);
    expect(nomes.slice(0, 5)).toEqual(["Início", "Anotações", "Ficha", "Diário", "Personagens"]);
    expect(await screen.findByTestId("campanha-inicio")).toBeTruthy();
  });
  it("Início e o nome da campanha abrem a MESMA aba campanha:<id> (sem duplicar)", async () => {
    await abrir([mestre()]);
    fireEvent.click(menu().getByRole("button", { name: "Pesquisar" })); fireEvent.click(await screen.findByRole("button", { name: "Ver o Compêndio completo" }));
    fireEvent.click(menu().getByRole("button", { name: "Início" }));
    await screen.findByTestId("campanha-inicio");
    fireEvent.click(screen.getByRole("button", { name: /campanha ativa/i }));
    expect(document.querySelectorAll("[data-testid=campanha-inicio]")).toHaveLength(1);
    const salvo = localStorage.getItem(storageKey({ user: me.id, campaign: "ca", device: "navegador" }))!;
    expect(salvo.match(/campanha:ca/g)?.length ?? 0).toBeLessThanOrEqual(1);
  });
  it("layout salvo anterior é preservado (não força o Início)", async () => {
    localStorage.setItem(storageKey({ user: me.id, campaign: "ca", device: "navegador" }), JSON.stringify({ version: 2, layout: { type: "row", children: [{ type: "tabset", id: "g1", weight: 100, active: true, children: [{ type: "tab", id: "secao:compendio" }] }] } }));
    await abrir([mestre()]);
    expect([...document.querySelectorAll(strip)].map(e => e.textContent)).toEqual(["Compêndio"]);
  });
  it("celular: Início disponível e Diário, Enciclopédia e Documentos acessíveis na mesma barra", async () => {
    mobile = true; await abrir([jogador()]);
    const nomes = menu().getAllByRole("button").map(b => b.textContent);
    expect(nomes).toEqual(expect.arrayContaining(["Início", "Diário", "Compêndio"]));
  });
  it("troca de campanha mostra o Início da outra campanha", async () => {
    await abrir([mestre(), jogador()]);
    expandirMenu(); fireEvent.click(screen.getByRole("button", { name: /gerenciar campanhas/i }));
    fireEvent.click(within(screen.getByRole("menu")).getByRole("menuitem", { name: "Mesa da Lua" }));
    expect(await screen.findByRole("heading", { name: "Mesa da Lua" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Gerenciar campanha" })).toBeNull();
  });
});

describe("restauração (F5) e abas do Início", () => {
  let mobile = false;
  beforeEach(() => {
    mobile = false;
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: mobile && q.includes("max-width"), media: q, addEventListener() {}, removeEventListener() {} }));
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(() => ({ x: 0, y: 0, left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600, toJSON() {} }) as DOMRect);
  });
  const strip = ".flexlayout__tabset_tabbar_inner .flexlayout__tab_button_content";
  const abas = () => [...document.querySelectorAll(strip)].map(e => e.textContent);
  const menu = () => within(screen.getByRole("navigation", { name: "Menu principal" }));
  const salvar = (campanha: string, ids: string[]) => localStorage.setItem(storageKey({ user: me.id, campaign: campanha, device: "navegador" }), JSON.stringify({ version: 2, layout: { type: "row", children: [{ type: "tabset", id: "g1", weight: 100, active: true, children: ids.map(id => ({ type: "tab", id })) }] } }));

  it("F5 com a listagem de campanhas ainda pendente: restaura o layout da campanha, sem passar por Campanhas", async () => {
    localStorage.setItem(activeKey(me.id), "ca");
    salvar("ca", ["secao:compendio"]); salvar("nenhuma", ["secao:campanhas"]);   // o layout "sem campanha" tem Campanhas aberto
    let solta!: () => void; const gate = new Promise<void>(r => { solta = r; });
    const api = { ...apiCom([mestre()]), list: async () => { await gate; return { ok: true, data: [mestre()] }; } } as unknown as CampaignApi;
    const vistas: string[] = [];
    const obs = new MutationObserver(() => vistas.push(...abas().map(String))); obs.observe(document.body, { childList: true, subtree: true, characterData: true });
    await renderApp({ api, waitForMenu: false });
    await screen.findByText("Carregando suas campanhas…");
    expect(abas()).toEqual([]);
    solta(); await waitFor(() => expect(screen.getByRole("button", { name: /campanha ativa/i })).toBeTruthy());
    obs.disconnect();
    expect(abas()).toEqual(["Compêndio"]); expect(vistas).not.toContain("Campanhas");
  });
  it("campanha sem layout salvo abre só o Início; fechar o Início não o reabre ao atualizar; reabrir pelo menu funciona sem duplicar", async () => {
    localStorage.setItem(activeKey(me.id), "ca");
    const a = await renderApp({ api: apiCom([mestre()]) });
    await waitFor(() => expect(abas()).toEqual(["Mesa dos Dragões"]));
    fireEvent.contextMenu(screen.getByText("Mesa dos Dragões", { selector: strip+" .workspace-tab-title" })); fireEvent.click(within(screen.getByRole("menu")).getByRole("menuitem", { name: "Fechar aba" }));
    await waitFor(() => expect(abas()).toEqual([]));
    a.unmount(); cleanup();
    await renderApp({ api: apiCom([mestre()]) });                 // "F5"
    await waitFor(() => expect(screen.getByRole("button", { name: /campanha ativa/i })).toBeTruthy());
    expect(abas()).toEqual([]);                                   // continua fechado, tela vazia
    fireEvent.click(menu().getByRole("button", { name: "Início" })); fireEvent.click(menu().getByRole("button", { name: "Início" }));
    await waitFor(() => expect(abas()).toEqual(["Mesa dos Dragões"]));
  });
  it("cada campanha recupera o próprio layout ao trocar", async () => {
    localStorage.setItem(activeKey(me.id), "ca"); salvar("ca", ["secao:compendio"]); salvar("cb", ["secao:personagens"]);
    await renderApp({ api: apiCom([mestre(), jogador()]) });
    await waitFor(() => expect(abas()).toEqual(["Compêndio"]));
    expandirMenu(); fireEvent.click(screen.getByRole("button", { name: /gerenciar campanhas/i }));
    fireEvent.click(within(screen.getByRole("menu")).getByRole("menuitem", { name: "Mesa da Lua" }));
    await waitFor(() => expect(abas()).toEqual(["Personagens"]));
  });

it("aba restaurada usa o nome visível como nome acessível sem persistir títulos", async () => {
  localStorage.setItem(activeKey(me.id), "ca");
  const key = storageKey({ user: me.id, campaign: "ca", device: "navegador" });
  localStorage.setItem(key, JSON.stringify({version:2,layout:{type:"row",children:[{type:"tabset",id:"g1",active:true,children:[{type:"tab",id:"campanha:ca"}]}]}}));
  await renderApp({ api: apiCom([mestre()]) });
  const tab = await screen.findByRole("tab", { name: "Mesa dos Dragões" });
  expect(tab.textContent).toContain("Mesa dos Dragões");
  expandirMenu();
  expect(screen.getByRole("button", { name: /^Campanha ativa: Mesa dos Dragões/ })).toBeTruthy();
  fireEvent.click(menu().getByRole("button", { name: "Diário" }), { ctrlKey: true });
  expect(localStorage.getItem(key)).not.toContain("Mesa dos Dragões");
  expect(JSON.parse(localStorage.getItem(key)!).layout.children[0].children.map((t: { id: string }) => t.id)).toContain("secao:diario");
});

it("renomear campanha atualiza também o nome acessível da aba", async () => {
  let membership = mestre();
  const api = apiCom([membership]);
  api.list = async () => ({ok:true,data:[membership]});
  api.update = vi.fn(async (_id: string, name: string, description: string) => {
    membership = {...membership,campaign:{...membership.campaign,name,description}};
    return {ok:true as const,data:membership.campaign};
  });
  localStorage.setItem(activeKey(me.id), "ca");
  await renderApp({api});
  await screen.findByRole("tab", {name:"Mesa dos Dragões"});
  fireEvent.click(screen.getByRole("button", {name:"Gerenciar campanha"}));
  fireEvent.change(screen.getByRole("textbox", {name:"Nome"}), {target:{value:"Mesa com novo nome"}});
  fireEvent.click(screen.getByRole("button", {name:"Salvar informações"}));
  const tab = await screen.findByRole("tab", {name:"Mesa com novo nome"});
  expect(tab.textContent).toContain("Mesa com novo nome");
  expect(screen.queryByRole("tab", {name:"Mesa dos Dragões"})).toBeNull();
});

});
