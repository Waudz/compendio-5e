// @vitest-environment jsdom
// Diário, Planejamento e capa de ponta a ponta no aplicativo (API de registros em memória, com a RLS imitada).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { CampaignApi, Membership } from "./campaigns";
import { activeKey } from "./CampaignsContext";
import type { CapaApi } from "./capa";
import type { Registro } from "./registros";
import { registrosEmMemoria } from "./registrosMemoria";
import { me, memoryStorage, renderApp } from "./testUtils";

// O BlockNote real é carregado sob demanda e testado à parte (editorRico.test.tsx); aqui um editor mínimo com o mesmo contrato.
vi.mock("./PageEditor", async () => {
  const { paraBlocos, deBlocos } = await import("./registros");
  return { default: ({ inicial, onChange, editavel = true, rotulo }: { inicial: never[]; onChange?: (b: never[]) => void; editavel?: boolean; rotulo?: string }) => editavel
    ? <textarea aria-label={rotulo} defaultValue={deBlocos(inicial)} onChange={e => onChange?.(paraBlocos(e.target.value) as never[])}/>
    : <div>{deBlocos(inicial).split(/\n\n/).map((p, i) => <p key={i}>{p}</p>)}</div> };
});

const mestre: Membership = { role: "mestre", campaign: { id: "ca", name: "Mesa dos Dragões", description: "Desc.", created_at: "" } };
const jogador: Membership = { role: "jogador", campaign: { id: "ca", name: "Mesa dos Dragões", description: "Desc.", created_at: "" } };
const apiC = (m: Membership) => ({ list: async () => ({ ok: true, data: [m] }) }) as unknown as CampaignApi;
const par = (text: string) => ({ type: "paragraph", content: [{ type: "text", text, styles: {} }] });
const base = { campaignId: "ca", ownerId: "u1", meta: {}, version: 1, createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z" };
const reg = (o: Partial<Registro> & Pick<Registro, "id" | "kind" | "title">): Registro => ({ ...base, visibility: "private", content: [], ...o });

beforeEach(() => {
  vi.stubGlobal("localStorage", memoryStorage());
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(() => ({ x: 0, y: 0, left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600, toJSON() {} }) as DOMRect);
  window.history.pushState({}, "", "/"); localStorage.setItem(activeKey(me.id), "ca");
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const menu = () => within(screen.getByRole("navigation", { name: "Menu principal" }));
const abrirSecao = async (nome: string) => { await waitFor(() => expect(menu().getByRole("button", { name: nome })).toBeTruthy()); fireEvent.click(menu().getByRole("button", { name: nome })); };

const escolherMes = (nome: string) => { fireEvent.click(screen.getByRole("button", { name: "Mês" })); fireEvent.click(screen.getByRole("option", { name: nome })); };

describe("Diário (mestre)", () => {
  it("cria, edita com data de Harptos, publica; o Início passa a mostrar título, data e o resumo do começo do texto", async () => {
    const registros = registrosEmMemoria("mestre");
    await renderApp({ api: apiC(mestre), registros });
    expect((await screen.findByTestId("diario-vazio")).textContent).toMatch(/Nenhuma entrada compartilhada/);   // Início sem registros: estado vazio
    await abrirSecao("Diário");
    expect(await screen.findByTestId("diario-lista-vazia")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Novo registro/ }));
    const titulo = await screen.findByLabelText("Título");
    fireEvent.change(titulo, { target: { value: "4ª Sessão — Caverna" } });
    fireEvent.change(screen.getByLabelText("Dia"), { target: { value: "3" } });
    escolherMes("Nightal");
    fireEvent.change(screen.getByLabelText("Ano"), { target: { value: "1491" } });
    fireEvent.change(screen.getByLabelText("Texto do registro"), { target: { value: "Primeiro parágrafo do registro.\n\nSegundo parágrafo." } });
    fireEvent.click(screen.getByRole("button", { name: "Concluir edição" }));
    await screen.findByRole("heading", { name: "4ª Sessão — Caverna" });
    expect(registros.dados[0].visibility).toBe("private");                       // salvar não publica
    fireEvent.click(screen.getByRole("button", { name: "Ações do registro" })); fireEvent.click(screen.getByRole("menuitem", { name: "Compartilhar com os jogadores" }));
    await screen.findByText("Compartilhado com os jogadores.");
    expect(registros.dados[0].visibility).toBe("campaign");
    expect(registros.dados[0].meta).toEqual({ sessao: { dia: 3, mes: 12, ano: 1491 }, numero: 1 });   // o número da sessão vem sozinho, na ordem de criação
    fireEvent.click(menu().getByRole("button", { name: "Início" }));
    expect((await screen.findAllByText("3 de Nightal, 1491 DR")).length).toBeGreaterThan(0);
    // o cartão do Início mostra um resumo (até 360 caracteres), não só o primeiro parágrafo
    expect(document.querySelector(".home-diario-card")?.textContent).toContain("Primeiro parágrafo do registro.");
    expect(screen.getByRole("button", { name: /Abrir no Diário/ })).toBeTruthy();
  });
  it("recusa data inválida e título vazio sem gravar", async () => {
    const registros = registrosEmMemoria("mestre", "u1", [reg({ id: "d1", kind: "diary", title: "X", content: [par("a")] })]);
    await renderApp({ api: apiC(mestre), registros });
    await abrirSecao("Diário"); fireEvent.click(await screen.findByRole("button", { name: /^X/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Ações do registro" })); fireEvent.click(screen.getByRole("menuitem", { name: "Editar" })); await screen.findByLabelText("Dia");
    fireEvent.change(await screen.findByLabelText("Dia"), { target: { value: "45" } });
    escolherMes("Hammer"); fireEvent.change(screen.getByLabelText("Ano"), { target: { value: "1491" } });
    expect((await screen.findByText(/Data inválida/)).getAttribute("role")).toBe("alert");
    fireEvent.change(screen.getByLabelText("Dia"), { target: { value: "" } }); escolherMes("Mês ou festividade"); fireEvent.change(screen.getByLabelText("Ano"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Título"), { target: { value: "  " } });
    expect((await screen.findByText(/título deve ter/i))).toBeTruthy();
    expect(registros.dados[0].version).toBe(1);
  });
  it("data pela metade não acusa erro, o texto continua salvando e concluir é que cobra", async () => {
    const registros = registrosEmMemoria("mestre", "u1", [reg({ id: "d1", kind: "diary", title: "X", meta: { sessao: { dia: 2, mes: 12, ano: 1491 } }, content: [par("a")] })]);
    await renderApp({ api: apiC(mestre), registros });
    await abrirSecao("Diário"); fireEvent.click(await screen.findByRole("button", { name: /^X/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Ações do registro" })); fireEvent.click(screen.getByRole("menuitem", { name: "Editar" }));
    fireEvent.change(await screen.findByLabelText("Dia"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Título"), { target: { value: "Y" } });
    await waitFor(() => expect(registros.dados[0].title).toBe("Y"), { timeout: 4000 });
    expect(registros.dados[0].meta).toEqual({ sessao: { dia: 2, mes: 12, ano: 1491 } });
    expect(screen.queryByText(/Data inválida/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Concluir edição" }));
    expect(await screen.findByText(/Data inválida/)).toBeTruthy();
    expect(screen.getByLabelText("Dia")).toBeTruthy();
  });
  it("abre em leitura; excluir pede confirmação e vai para a lixeira", async () => {
    const registros = registrosEmMemoria("mestre", "u1", [reg({ id: "d1", kind: "diary", title: "Apagar", content: [par("texto")] })]);
    await renderApp({ api: apiC(mestre), registros });
    await abrirSecao("Diário"); fireEvent.click(await screen.findByRole("button", { name: /^Apagar/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Ações do registro" }));
    expect(screen.queryByLabelText("Título")).toBeNull();
    fireEvent.click(screen.getByRole("menuitem", { name: "Excluir" }));
    expect(registros.dados).toHaveLength(1);
    fireEvent.click(within(screen.getByRole("dialog", { name: "Excluir registro" })).getByRole("button", { name: "Excluir" }));
    await waitFor(() => expect(registros.dados).toHaveLength(0));
  });
});

describe("Diário (jogador)", () => {
  const dados = () => [
    reg({ id: "d1", kind: "diary", title: "Publicado antigo", visibility: "campaign", meta: { sessao: { dia: 1, mes: 1, ano: 1491 } }, content: [par("Antigo.")] }),
    reg({ id: "d2", kind: "diary", title: "Segredo do mestre", visibility: "private", meta: { sessao: { dia: 1, mes: 6, ano: 1491 } }, content: [par("Culto do prefeito.")] }),
    reg({ id: "d3", kind: "diary", title: "Publicado recente", visibility: "campaign", meta: { sessao: { dia: 5, mes: 3, ano: 1491 } }, content: [{ type: "image" }, par("Texto recente.")] }),
    reg({ id: "s1", kind: "scene", title: "Cena privada", visibility: "private", content: [par("plano")] }),
  ];
  it("lista e Início mostram só o publicado mais recente; privados e cenas não aparecem", async () => {
    await renderApp({ api: apiC(jogador), registros: registrosEmMemoria("jogador", "u2", dados()) });
    expect(await screen.findByText("Publicado recente")).toBeTruthy(); expect(screen.getByText("Texto recente.")).toBeTruthy();
    expect(screen.queryByText("Segredo do mestre")).toBeNull();
    await abrirSecao("Diário");
    await screen.findByText("Publicado antigo");
    expect(screen.queryByText("Segredo do mestre")).toBeNull(); expect(screen.queryByText("Culto do prefeito.")).toBeNull();
    expect(screen.queryByRole("button", { name: /Novo registro/ })).toBeNull();
    expect(screen.queryByText("Rascunho")).toBeNull();
  });
  it("abre o registro publicado só para leitura; não acessa o privado nem a cena pelo id", async () => {
    const registros = registrosEmMemoria("jogador", "u2", dados());
    await renderApp({ api: apiC(jogador), registros });
    await abrirSecao("Diário"); fireEvent.click(await screen.findByText("Publicado antigo"));
    expect(await screen.findByText("Antigo.")).toBeTruthy();
    expect(screen.queryByLabelText("Título")).toBeNull(); expect(screen.queryByRole("button", { name: "Salvar" })).toBeNull();
    expect((await registros.get("d2")).ok && (await registros.get("d2") as { data: unknown }).data).toBeNull();
    expect((await registros.get("s1") as { data: unknown }).data).toBeNull();
  });
  it("o menu do jogador tem Anotações (como o do mestre) e a seção abre", async () => {
    await renderApp({ api: apiC(jogador), registros: registrosEmMemoria("jogador", "u2", dados()) });
    await abrirSecao("Anotações");
    expect(await screen.findByRole("heading", { name: "Anotações" })).toBeTruthy();
  });
});

describe("Anotações: lista própria, sem quadros", () => {
  const dois = () => [
    reg({ id: "b1", kind: "board", ownerId: "u1", title: "Sessão do Mestre", meta: { colunas: [{ id: "c", secoes: [{ id: "s", titulo: "Seção", cartoes: ["cm1"] }] }] } }),
    reg({ id: "cm1", kind: "scene", ownerId: "u1", title: "Cena antiga do quadro", content: [par("o vilão é o taverneiro")] }),
    reg({ id: "cj1", kind: "scene", ownerId: "u2", title: "Nota do jogador", content: [par("desconfio do taverneiro")] }),
  ];
  it("mostra só as próprias (mesmo com um servidor que devolve tudo), abre pelo toque e salva sozinha sem mexer no quadro", async () => {
    const todos = dois();
    const base = registrosEmMemoria("mestre", "u1", todos);
    const vazador = { ...base, list: async (cid: string, kind: string) => ({ ok: true as const, data: base.dados.filter(r => r.campaignId === cid && r.kind === kind) }) } as unknown as typeof base;
    await renderApp({ api: apiC(mestre), registros: vazador });
    await abrirSecao("Anotações");
    const nota = await screen.findByRole("button", { name: /^Cena antiga do quadro/ });
    expect(screen.queryByText("Nota do jogador")).toBeNull();
    expect(screen.queryByLabelText("Texto da anotação")).toBeNull();
    fireEvent.click(nota);
    fireEvent.change(await screen.findByLabelText("Texto da anotação"), { target: { value: "Mudei de ideia." } });
    await waitFor(() => expect(JSON.stringify(base.dados.find(r => r.id === "cm1")!.content)).toContain("Mudei de ideia."), { timeout: 4000 });
    expect(base.dados.find(r => r.id === "cm1")!.visibility).toBe("private");
    expect(base.dados.find(r => r.id === "b1")!.version).toBe(1);
  });
  it("sem anotações nada é criado sozinho; 'Nova anotação' cria uma privada", async () => {
    const registros = registrosEmMemoria("mestre");
    await renderApp({ api: apiC(mestre), registros });
    await abrirSecao("Anotações");
    expect(await screen.findByText("Nenhuma anotação ainda.")).toBeTruthy();
    expect(registros.dados).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Nova anotação" }));
    await screen.findByLabelText("Texto da anotação");
    expect(registros.dados).toMatchObject([{ kind: "scene", visibility: "private" }]);
  });
});

describe("Capa da campanha", () => {
  const capaEmMemoria = (): CapaApi & { url: string | null } => {
    const s = { url: null as string | null };
    return { get url() { return s.url; }, obter: async () => ({ ok: true as const, data: s.url }), definir: async (_c: string, f: File) => { s.url = `blob:${f.name}`; return { ok: true as const, data: s.url }; }, remover: async () => { s.url = null; return { ok: true as const, data: true as const }; } } as never;
  };
  it("mestre adiciona, substitui e remove; jogador só vê", async () => {
    const capa = capaEmMemoria();
    await renderApp({ api: apiC(mestre), capa });
    expect(await screen.findByText("Sem capa")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", {name:"Configurações da campanha"}));
    vi.stubGlobal("URL", Object.assign(URL, {createObjectURL: (f:File)=>`blob:${f.name}`, revokeObjectURL:()=>{}}));
    const input = () => document.querySelector("input[type=file]") as HTMLInputElement;
    fireEvent.change(input(), { target: { files: [new File(["x"], "capa.png", { type: "image/png" })] } });
    fireEvent.click(await screen.findByRole("button", {name:"Salvar enquadramento"}));
    const img = await screen.findByAltText("Capa atual"); expect(img.getAttribute("src")).toBe("blob:capa.png");
    fireEvent.change(input(), { target: { files: [new File(["y"], "nova.webp", { type: "image/webp" })] } });
    await waitFor(() => expect((screen.getByAltText("Capa atual")).getAttribute("src")).toBe("blob:nova.webp"));
    fireEvent.click(screen.getByRole("button", {name:"Salvar enquadramento"}));
    await waitFor(()=>expect(capa.url).toBe("blob:nova.webp"));
    expect(screen.getByText("Substituir capa")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Remover capa" }));
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Remover capa" })).getByRole("button", { name: "Remover" }));
    await screen.findByText("Nenhuma imagem escolhida."); expect(capa.url).toBeNull();
    cleanup(); capa.definir("ca", new File(["z"], "x.jpg", { type: "image/jpeg" }));
    await renderApp({ api: apiC(jogador), capa });
    fireEvent.click(await screen.findByRole("tab", { name: /Mesa/ }));   // o layout salvo do mestre ainda tem a aba de Configurações aberta
    expect(await screen.findByAltText("Capa da campanha")).toBeTruthy();
    expect(document.querySelector("input[type=file]")).toBeNull(); expect(screen.queryByRole("button", { name: "Remover capa" })).toBeNull();
  });
  it("recusa tipo inválido e arquivo grande antes de enviar", async () => {
    const capa = capaEmMemoria(); const definir = vi.spyOn(capa, "definir");
    await renderApp({ api: apiC(mestre), capa });
    await screen.findByText("Sem capa");
    fireEvent.click(screen.getByRole("button", {name:"Configurações da campanha"}));
    const input = document.querySelector("input[type=file]") as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(["<svg/>"], "a.svg", { type: "image/svg+xml" })] } });
    expect((await screen.findByText(/JPEG, PNG ou WebP/)).getAttribute("role")).toBe("alert");
    const grande = new File(["x"], "g.png", { type: "image/png" }); Object.defineProperty(grande, "size", { value: 6 * 1024 * 1024 });
    fireEvent.change(input, { target: { files: [grande] } });
    expect(await screen.findByText(/no máximo 5 MB/)).toBeTruthy();
    expect(definir).not.toHaveBeenCalled();
  });
});

describe("Diário: estados vazios e datas", () => {
  it("entrada sem texto não mostra a folha; nova entrada foca o título e herda o ano; festividade dispensa o dia", async () => {
    const registros = registrosEmMemoria("mestre", "u1", [reg({ id: "d1", kind: "diary", title: "Vazia", meta: { sessao: { dia: 2, mes: 12, ano: 1491 } }, content: [] })]);
    await renderApp({ api: apiC(mestre), registros });
    await abrirSecao("Diário"); fireEvent.click(await screen.findByRole("button", { name: /^Vazia/ }));
    expect(await screen.findByText("Nenhum conteúdo escrito")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Entrada do Diário" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Documentos vinculados" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Novo registro/ }));
    const titulo = await screen.findByDisplayValue("Nova sessão");
    await waitFor(() => expect(document.activeElement).toBe(titulo));
    await waitFor(() => expect((screen.getByLabelText("Ano") as HTMLInputElement).value).toBe("1491"));
    escolherMes("Festival da Lua");
    expect(screen.queryByLabelText("Dia")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Concluir edição" }));
    await waitFor(() => expect(registros.dados.find(r => r.id !== "d1")?.meta).toEqual({ sessao: { festa: "festival-da-lua", ano: 1491 }, numero: 1 }));
  });
  it("o número da sessão aparece na lista do Diário, só nas entradas que o têm", async () => {
    const registros = registrosEmMemoria("mestre", "u1", [reg({ id: "d1", kind: "diary", title: "Sessão quatro", meta: { numero: 4 }, content: [] }), reg({ id: "d2", kind: "diary", title: "One shot", meta: {}, content: [] })]);
    await renderApp({ api: apiC(mestre), registros });
    await abrirSecao("Diário");
    expect(await screen.findByText(/^Sessão 4 · /)).toBeTruthy();
    expect(screen.queryAllByText(/^Sessão \d+/)).toHaveLength(1);
  });
  it("número da sessão: automático (o maior + 1), opcional e editável; sem número o campo some do meta", async () => {
    const registros = registrosEmMemoria("mestre", "u1", [reg({ id: "d1", kind: "diary", title: "Sessão quatro", meta: { numero: 4 }, content: [] }), reg({ id: "d2", kind: "diary", title: "One shot", meta: {}, content: [] })]);
    await renderApp({ api: apiC(mestre), registros });
    await abrirSecao("Diário");
    fireEvent.click(await screen.findByRole("button", { name: /Novo registro/ }));
    const campo = await screen.findByLabelText("Número da sessão") as HTMLInputElement;
    await waitFor(() => expect(campo.value).toBe("5"));
    fireEvent.change(campo, { target: { value: "" } });   // opcional: apagar tira o número
    fireEvent.click(screen.getByRole("button", { name: "Concluir edição" }));
    await waitFor(() => expect(registros.dados.find(r => r.title === "Nova sessão")?.meta).toEqual({}));
  });
});
