// @vitest-environment jsdom
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { renderApp, me, memoryStorage } from "../testUtils";
import { activeKey } from "../CampaignsContext";
import type { CampaignApi, Membership } from "../campaigns";
import { storageKey } from "../persistence";
import { jogadorPodeAdicionar } from "../catalogue/disponibilidade";
import { codexDemo } from "../dev/codexDemo";
import { registrosEmMemoria } from "../registrosMemoria";
import type { FonteAventureiros } from "../inicio";
import {
  avisarConhecimento,
  type CodexApi,
  type Conhecimento,
} from "./conhecimento";
// O BlockNote real é testado à parte (editorRico.test.tsx e textoRico.test.ts); aqui um editor mínimo com o mesmo contrato.
vi.mock("../PageEditor", async () => {
  const { marcacaoParaBlocos, blocosParaMarcacao } = await import("./textoRico");
  return { default: ({ inicial, onChange, rotulo }: { inicial: never[]; onChange?: (b: never[]) => void; rotulo?: string }) =>
    <textarea aria-label={rotulo} defaultValue={blocosParaMarcacao(inicial)} onChange={e => onChange?.(marcacaoParaBlocos(e.target.value) as never[])}/> };
});
const campaign = { id: "ca", name: "Mesa", description: "", created_at: "" };
const row = (patch: Partial<Conhecimento> = {}): Conhecimento => ({
  id: "g1",
  category: "monster",
  systemId: "dnd5e-2014",
  title: "Criatura revelada",
  visible: true,
  version: 1,
  ...patch,
});
const api = (items: Conhecimento[] = []): CodexApi => ({
  links:vi.fn(async()=>[]),link:vi.fn(async()=>"link"),unlink:vi.fn(async()=>{}),feed:vi.fn(async()=>({items:[],unread:0,discoveries:0})),
  list: vi.fn(async () => items),
  save: vi.fn(async () => "novo"),
  remove: vi.fn(async () => {}),
  upload: vi.fn(async () => ""),
  image: vi.fn(async () => new Blob()),
  holders: vi.fn(async () => []),
  reveal: vi.fn(async () => {}),
  preview: vi.fn(async () => ({ entry: null, links: [] })),
  seenAll: vi.fn(async()=>{}),
  seen: vi.fn(async () => {}),
});
async function mount(role: "mestre" | "jogador", codex: CodexApi = api(), aventureiros?: FonteAventureiros) {
  const membership: Membership = { role, campaign };
  await renderApp({
    codex,
    aventureiros,
    registros: registrosEmMemoria(role),   // o registro aberto na aba mostra o explorador de Personagens, que precisa da API de registros
    api: {
      list: async () => ({ ok: true, data: [membership] }),
    } as CampaignApi,
  });
  fireEvent.click(
    within(
      screen.getByRole("navigation", { name: "Menu principal" }),
    ).getByRole("button", { name: "Pesquisar" }),
  ); fireEvent.click(await screen.findByRole("button", { name: "Ver o Compêndio completo" }));
  await screen.findByRole("heading", { name: "Compêndio" });
  return codex;
}
const janela = () => within(screen.getByRole("dialog", { name: "Gerenciar conhecimento" }));
const nivel = (n: string) => fireEvent.click(janela().getByRole("radio", { name: n }));
const marcar = (n: string | RegExp) => fireEvent.click(janela().getByRole("checkbox", { name: n }));
const salvarConhecimento = async () => { fireEvent.click(janela().getByRole("button", { name: "Salvar conhecimento" })); await waitFor(() => expect(screen.queryByRole("dialog", { name: "Gerenciar conhecimento" })).toBeNull()); };
const portal = (name: string) =>
  screen.getByRole("button", { name: new RegExp("^" + name + " ") });
beforeEach(() => {
  vi.stubGlobal("localStorage", memoryStorage());
  localStorage.setItem(activeKey(me.id), "ca");
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    right: 1000,
    bottom: 800,
    width: 1000,
    height: 800,
    toJSON() {},
  } as DOMRect);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
describe("Compêndio unificado", () => {
  it("duas áreas, categorias ativas, sem entradas antigas; preserva busca e grade ao voltar", async () => {
    await mount("mestre");
    expect(
      within(screen.getByRole("group", { name: "Áreas do Compêndio" }))
        .getAllByRole("button")
        .map((x) => x.textContent),
    ).toEqual(["Campanha", "Regras"]);
    expect(document.querySelectorAll(".compendio-portal")).toHaveLength(5);
    fireEvent.click(within(screen.getByRole('group', { name: 'Áreas do Compêndio' })).getByRole('button', { name: 'Regras' }));
    expect(document.querySelectorAll(".compendio-portal")).toHaveLength(8);   // com Serviços (12/12)
    expect(
      document.querySelectorAll(".compendio-portal:disabled"),
    ).toHaveLength(0);
    fireEvent.click(portal("Itens"));
    fireEvent.change(screen.getByLabelText("Pesquisar no Compêndio"), {
      target: { value: "adaga" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Visualizar em grade" }));
    fireEvent.click(
      screen.getByRole("button",{name:"Voltar na aba"}),
    );
    fireEvent.click(portal("Itens"));
    expect(
      (screen.getByLabelText("Pesquisar no Compêndio") as HTMLInputElement)
        .value,
    ).toBe("adaga");
    expect(
      screen
        .getByRole("button", { name: "Visualizar em lista" }),
    ).toBeTruthy();
  });
  it("jogador só pesquisa a projeção de criaturas reveladas; nome não abre atributos ou imagem", async () => {
    await mount("jogador", api([row()]));
    fireEvent.click(portal("Bestiário"));
    const button = await screen.findByRole("button", {
      name: /^Criatura revelada/,
    });
    fireEvent.click(button);
    expect(screen.queryByText("SEGREDO")).toBeNull();
    expect(screen.queryByText("Classe de Armadura")).toBeNull();
    expect(screen.queryByRole("button", { name: /Novo registro/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Voltar na aba" }));   // a criatura abriu como página na aba
    fireEvent.change(await screen.findByRole("searchbox"), {
      target: { value: "goblin" },
    });
    expect(
      screen.queryByRole("button", { name: /^Criatura revelada/ }),
    ).toBeNull();
  });
  it("o catálogo oficial de itens fica inteiro à disposição do jogador, mágicos inclusive (04/12/2026)", async () => {
    await mount(
      "jogador",
      api([
        row({
          category: "item",
          definitionId: "ring-of-invisibility",
          title: "Anel da invisibilidade",
        }),
      ]),
    );
    fireEvent.click(within(screen.getByRole('group', { name: 'Áreas do Compêndio' })).getByRole('button', { name: 'Regras' }));
    fireEvent.click(portal("Itens"));
    fireEvent.change(screen.getByLabelText("Pesquisar no Compêndio"), {
      target: { value: "ring of invisibility" },
    });
    expect(
      await screen.findByRole("button", { name: /^Anel de Invisibilidade/i }),
    ).toBeTruthy();
    expect(jogadorPodeAdicionar("ring-of-invisibility")).toBe(true);
    fireEvent.change(screen.getByLabelText("Pesquisar no Compêndio"), {
      target: { value: "holy avenger" },
    });
    expect(await screen.findByRole("button", { name: /^Vingadora sagrada/i })).toBeTruthy();
  });
  it("link direto restaurado abre o item mágico do catálogo oficial", async () => {
    localStorage.setItem(
      storageKey({ user: me.id, campaign: "ca", device: "navegador" }),
      JSON.stringify({
        version: 2,
        layout: {
          type: "row",
          children: [
            {
              type: "tabset",
              children: [{ type: "tab", id: "item:ring-of-invisibility" }],
            },
          ],
        },
      }),
    );
    await renderApp({
      codex: api(),
      api: {
        list: async () => ({ ok: true, data: [{ role: "jogador", campaign }] }),
      } as CampaignApi,
    });
    expect(await screen.findByRole("heading", { name: /Anel de Invisibilidade/i })).toBeTruthy();
    expect(screen.queryByText("Item não descoberto nesta campanha.")).toBeNull();
  });
  it("atualiza o portador publicado quando a projeção é recarregada após uma transferência", async () => {
    const entry = row({
      category: "item",
      definitionId: "ring-of-invisibility",
      title: "Anel revelado",
    });
    const codex = api([entry]);
    vi.mocked(codex.holders).mockResolvedValue([
      { id: "p1", title: "Portador A" },
    ]);
    await mount("jogador", codex);
    fireEvent.click(portal("Documentos"));
    fireEvent.click(
      await screen.findByRole("button", { name: /^Anel revelado / }),
    );
    expect(await screen.findByText("Em posse de Portador A")).toBeTruthy();
    vi.mocked(codex.holders).mockResolvedValue([
      { id: "p2", title: "Portador B" },
    ]);
    vi.mocked(codex.list).mockResolvedValue([{ ...entry }]);
    act(() => avisarConhecimento());
    expect(await screen.findByText("Em posse de Portador B")).toBeTruthy();
    expect(screen.queryByText("Em posse de Portador A")).toBeNull();
  });
  const npc = (codex: CodexApi) => codex.save("ca", null, 0, {
    category: "npc", systemId: "dnd5e-2014", title: "Edric Voss", secret: "SEGREDO",
    fields: { nickname: "O Corvo", occupation: "Contrabandista", history: "Nasceu no porto" },
  });
  // o registro abre como página na própria aba (com histórico), não mais numa janela sobre a lista
  const pagina = () => (document.querySelector(".explorador-principal") ?? document.querySelector(".workspace-page")) as HTMLElement;
  const carta = () => within(pagina());
  const acaoCarta = (name:string) => { fireEvent.click(carta().queryByRole('button',{name:'Mais ações do NPC'})??carta().queryByRole('button',{name:'Mais ações da criatura'})??carta().getByRole('button',{name:'Mais ações do registro'})); return screen.getByRole('menuitem',{name}); };
  const editarNaCarta = () => carta().getByRole('button', { name: /^Editar (identidade|registro)$/ });
  const gerenciar = async () => { fireEvent.click(carta().getByRole("button", { name: "Gerenciar conhecimento" })); await screen.findByRole("dialog", { name: "Gerenciar conhecimento" }); };
  const alternarPrevia = async () => {
    fireEvent.click(screen.getByRole('button',{name:/gerenciar campanhas/i}));
    fireEvent.click(within(screen.getByRole('menu')).getByRole('menuitem',{name:/^(Ver como jogador|Voltar à visão de mestre)$/}));
    await waitFor(()=>expect(screen.queryByRole('menu')).toBeNull());
    fireEvent.click(within(screen.getByRole('navigation',{name:'Menu principal'})).getByRole('button',{name:'Pesquisar'})); fireEvent.click(await screen.findByRole("button", { name: "Ver o Compêndio completo" }));
    fireEvent.click(await screen.findByRole('button',{name:'Campanha'}));
  };
  const abrirRegistro = async (portalNome: string, nome: string) => {
    fireEvent.click(portal(portalNome));
    fireEvent.click(await screen.findByRole("button", { name: new RegExp("^" + nome) }));
    await carta().findByRole("heading", { name: nome, level: 1 });
  };
  it("consulta limpa; gerenciar é rascunho (cancelar não grava) e salvar é uma única operação; a prévia é a do jogador", async () => {
    const codex = codexDemo(true, "ca"), revelar = vi.spyOn(codex, "reveal");
    const id = await npc(codex);
    await mount("mestre", codex);
    await abrirRegistro("Personagens", "Edric Voss");
    expect(carta().queryAllByRole("button", { name: /^(Revelar|Ocultar) / })).toHaveLength(0);
    expect(carta().queryByRole("button", { name: "Ver ficha" })).toBeNull();   // NPC sem ficha vinculada
    await gerenciar();
    nivel("Relatado"); marcar("Alcunha");
    fireEvent.click(janela().getByRole("button", { name: "Cancelar" }));
    expect(revelar).not.toHaveBeenCalled();
    expect(await codexDemo(false, "ca").list("ca")).toEqual([]);
    expect((await codexDemo(false, "ca").feed("ca")).unread).toBe(0);
    await gerenciar();
    expect((janela().getByRole("radio", { name: "Desconhecido" }) as HTMLInputElement).checked).toBe(true);
    nivel("Reconhecido");
    // a predefinição é só o ponto de partida: aqui o nome verdadeiro e a descrição saem
    marcar("Nome verdadeiro"); marcar("Função");
    const descricao = janela().queryByRole("checkbox", { name: "Descrição" }) as HTMLInputElement | null;
    if (descricao?.checked) fireEvent.click(descricao);
    expect(janela().getByRole("status").textContent).toBe("2 de 5 informações liberadas");
    const previaDaJanela = within(janela().getByRole("region", { name: "O que o jogador vê" }));
    expect(previaDaJanela.getByText("O Corvo")).toBeTruthy();
    expect(previaDaJanela.queryByText(/Edric/)).toBeNull();
    await salvarConhecimento();
    expect(revelar).toHaveBeenCalledTimes(1);
    expect((await codexDemo(false, "ca").feed("ca")).unread).toBe(1);
    // reabrir mantém o nível escolhido e a personalização
    await waitFor(() => expect(carta().getByRole("button", { name: "Gerenciar conhecimento" })).toBeTruthy());
    await gerenciar();
    expect((janela().getByRole("radio", { name: "Reconhecido" }) as HTMLInputElement).checked).toBe(true);
    expect((janela().getByRole("checkbox", { name: "Função" }) as HTMLInputElement).checked).toBe(true);
    expect((janela().getByRole("checkbox", { name: "Nome verdadeiro" }) as HTMLInputElement).checked).toBe(false);
    fireEvent.click(janela().getByRole("button", { name: "Cancelar" }));
    await alternarPrevia();
    await abrirRegistro("Personagens", "O Corvo");
    const previa=pagina();
    expect(within(previa).getByText("Contrabandista")).toBeTruthy();
    expect(previa.textContent).not.toMatch(/Edric|Nasceu|SEGREDO|História|Reconhecido|Rumor|Conhecimento/);
    expect(within(previa).queryByRole("button",{name:'Mais ações do registro'})).toBeNull();
    await waitFor(()=>expect([...document.querySelectorAll('.workspace-tab-title')].map(x=>x.textContent)).toContain('O Corvo'));
    expect(document.querySelector('.flexlayout__tabset_tabbar_inner')?.textContent).not.toContain('Edric');
    const [visto]=await codexDemo(false,"ca").list("ca");
    expect(visto).toMatchObject({id,title:'O Corvo',fields:{nickname:'O Corvo',occupation:'Contrabandista'}});
    expect(JSON.stringify(visto)).not.toMatch(/Edric|Nasceu|SEGREDO/);
    await alternarPrevia();
    await abrirRegistro('Personagens','Edric Voss');
  });
  it("Bestiário: o menu da lista é o mesmo para qualquer criatura e a aba nunca fica vazia nem inventa texto", async () => {
    const codex = codexDemo(true, "ca");
    await mount("mestre", codex);
    fireEvent.click(portal("Bestiário"));
    fireEvent.change(await screen.findByLabelText("Pesquisar no Compêndio"), { target: { value: "abutre" } });
    const acoesDoAbutre = await screen.findByRole("button", { name: "Ações de Abutre" });
    const cartao = acoesDoAbutre.closest("li")!.querySelector<HTMLButtonElement>(".cd-card-main")!;
    fireEvent.click(acoesDoAbutre);
    const itens = screen.getAllByRole("menuitem").map(x => x.textContent!.trim());
    expect(itens).toEqual(["Abrir", "Abrir em nova aba", "Abrir no painel lateral", "Editar", "Gerenciar conhecimento", "Fixar criatura"]);
    fireEvent.keyDown(document.body, { key: "Escape" });
    fireEvent.click(cartao);
    await screen.findByRole("navigation", { name: "Seções da ficha" });
    const ficha = pagina();
    fireEvent.click(within(await within(ficha).findByRole("navigation", { name: "Seções da ficha" })).getByRole("button", { name: "Identidade" }));
    const aba = within(await within(ficha).findByRole("region", { name: "Identidade" }));
    expect(aba.getByText(/Sem descrição narrativa/)).toBeTruthy();
    expect((await aba.findByRole("region", { name: "Ambientes" })).textContent).toMatch(/Deserto/);
    expect(aba.queryByText(/SRD/)).toBeNull();
    expect(await codex.list("ca")).toEqual([]);
    // gerenciar cria o registro secreto: nada é revelado até salvar
    fireEvent.click(within(ficha).getByRole("button", { name: "Gerenciar conhecimento" }));   // o olho do cabeçalho
    await screen.findByRole("dialog", { name: "Gerenciar conhecimento" });
    expect((janela().getByRole("radio", { name: "Desconhecido" }) as HTMLInputElement).checked).toBe(true);
    expect(await codexDemo(false, "ca").list("ca")).toEqual([]);
    fireEvent.click(janela().getByRole("button", { name: "Cancelar" }));
  });
  it("Descobertas: tipo válido por padrão; objeto ganha posse sem cadastro duplo; vínculo com o Diário não chega ao jogador oculto", async () => {
    const codex = codexDemo(true, "ca");
    await mount("mestre", codex);
    fireEvent.click(portal("Documentos"));
    fireEvent.click(await screen.findByRole("button", { name: "Criar documento" }));
    const editor = () => within(screen.getByRole("dialog", { name: "Novo documento" }));
    expect((editor().getByRole("combobox", { name: "Tipo de documento" }) as HTMLSelectElement).value).toBe("Documento");
    fireEvent.change(editor().getByLabelText("Nome"), { target: { value: "Carta de Thamlin" } });
    fireEvent.change(editor().getByRole("combobox", { name: "Tipo de documento" }), { target: { value: "Carta" } });
    fireEvent.click(editor().getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Novo documento" })).toBeNull());
    expect((await codex.list("ca"))[0]).toMatchObject({ category: "discovery", visible: false, fields: { type: "Carta" } });
    fireEvent.click(await screen.findByRole("button", { name: "Mais ações do registro" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Gerenciar posse" }));
    await screen.findByRole("dialog", { name: "Posse de Carta de Thamlin" });
    const posse = () => within(screen.getByRole("dialog", { name: "Posse de Carta de Thamlin" }));
    fireEvent.click(await posse().findByRole("button", { name: "Criar o objeto desta Descoberta" }));
    await posse().findByText("Ninguém está com este objeto.");
    const [comObjeto] = await codex.list("ca");
    expect(comObjeto.objectDefinitionId).toMatch(/^custom-desc-carta-/);
    expect((await codex.definitions!("ca")).map(d => d.definitionId)).toEqual([comObjeto.objectDefinitionId]);
    expect(await codex.list("ca")).toHaveLength(1);
    fireEvent.click(posse().getAllByRole("button", { name: "Fechar" }).at(-1)!);
    expect(await codexDemo(false, "ca").list("ca")).toEqual([]);
    const pista = await codex.save("ca", null, 0, { category: "discovery", systemId: "dnd5e-2014", title: "Pegadas", fields: { type: "Pista" } });
    await codex.vincularDiario!("ca", pista, "diario-1", true);
    expect(await codex.vinculosDeDiario!("ca")).toEqual([expect.objectContaining({ entryId: pista, diaryId: "diario-1" })]);
    expect(await codexDemo(false, "ca").vinculosDeDiario!("ca")).toEqual([]);
  });
  it("ficha que virou NPC pelo ciclo de vida aparece entre os NPCs e não em Aventureiros", async () => {
    const fonte = { listar: vi.fn(async () => ({ ok: true as const, data: [] })), listarTodos: vi.fn(async () => ({ ok: true as const, data: [
      { id: "pj1", nome: "Lyra", classe: "Ladina", nivel: 3, alcunha: null, descricao: null, retratoUrl: null },
      { id: "pj2", nome: "Sofia Romanov", classe: "Bárbaro", nivel: 4, alcunha: null, descricao: null, retratoUrl: null, situacao: "npc" }] })) };
    await mount("mestre", codexDemo(true, "ca"), fonte as unknown as FonteAventureiros);
    fireEvent.click(portal("Personagens"));
    const aventureiros = await screen.findByRole("region", { name: "Aventureiros" }).catch(() => null);
    const sofia = await screen.findByRole("button", { name: /^Sofia Romanov/ });
    expect(sofia.closest("section")?.querySelector("h2")?.textContent).toMatch(/NPC/);
    expect(aventureiros ? within(aventureiros).queryByRole("button", { name: /^Sofia Romanov/ }) : null).toBeNull();
  });
  it("filtro do mestre por conhecimento combina com a pesquisa; o jogador não o recebe", async () => {
    const codex = codexDemo(true, "ca");
    const a = await npc(codex);
    await codex.save("ca", null, 0, { category: "npc", systemId: "dnd5e-2014", title: "Mira" });
    await codex.reveal("ca", a, 1, { visible: true, revealed: ["name"] });
    await mount("mestre", codex);
    fireEvent.click(portal("Personagens"));
    const filtro = () => { if (!screen.queryByLabelText("Filtrar por conhecimento")) fireEvent.click(screen.getByRole("button", { name: /^Filtros/ })); return screen.getByRole("combobox", { name: "Filtrar por conhecimento" }); };
    await screen.findByRole("button", { name: /^Mira/ });
    fireEvent.change(filtro(), { target: { value: "desconhecidos" } });
    expect(screen.queryByRole("button", { name: /^Edric Voss/ })).toBeNull();
    expect(screen.getByRole("button", { name: /^Mira/ })).toBeTruthy();
    fireEvent.change(filtro(), { target: { value: "conhecidos" } });
    expect(screen.getByRole("button", { name: /^Edric Voss/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Mira/ })).toBeNull();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "mira" } });
    expect(screen.queryByRole("button", { name: /^Mira/ })).toBeNull();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "" } });
    await alternarPrevia();
    fireEvent.click(within(screen.getByRole("navigation", { name: "Menu principal" })).getByRole("button", { name: "Pesquisar" })); fireEvent.click(await screen.findByRole("button", { name: "Ver o Compêndio completo" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Personagens / }));
    expect(screen.queryByRole("combobox", { name: "Filtrar por conhecimento dos jogadores" })).toBeNull();
    await alternarPrevia();
  });
  it("registro abre como página na própria aba; Voltar devolve a lista com pesquisa e visualização, sem criar aba", async () => {
    const codex = codexDemo(true, "ca");
    await npc(codex);
    await mount("mestre", codex);
    fireEvent.click(portal("Personagens"));
    await screen.findByRole("button", { name: /^Edric Voss/ });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "edric" } });
    fireEvent.click(screen.getByRole("button", { name: "Visualizar em lista" }));
    const antes = document.querySelectorAll(".flexlayout__tab_button").length;
    fireEvent.click(screen.getByRole("button", { name: /^Edric Voss/ }));
    expect(await carta().findByRole("heading", { name: "Edric Voss", level: 1 })).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.querySelectorAll(".flexlayout__tab_button")).toHaveLength(antes);
    fireEvent.click(screen.getByRole("button", { name: "Voltar na aba" }));
    expect((await screen.findByRole("searchbox") as HTMLInputElement).value).toBe("edric");
    expect(screen.getByRole("button", { name: "Visualizar em grade" })).toBeTruthy();
    expect(document.querySelectorAll(".flexlayout__tab_button")).toHaveLength(antes);
  });
  it("residência vinculada aparece no próprio campo, sem cartão de relacionados; @ cita outro registro", async () => {
    const codex = codexDemo(true, "ca");
    const cidade = await codex.save("ca", null, 0, { category: "location", systemId: "dnd5e-2014", title: "Daggerford" });
    const id = await npc(codex);
    await codex.link("ca", id, cidade, { kind: "resident", label: "Habita", inverse: "Habitante" });
    await mount("mestre", codex);
    await abrirRegistro("Personagens", "Edric Voss");
    // o vínculo preenche o campo Residência com o nome do local (clicável); não há cartão separado em Relacionados
    expect(await carta().findByText("Residência")).toBeTruthy();
    expect(carta().getAllByRole("button",{name:"Daggerford"})).toHaveLength(1);
    expect(carta().queryByRole("region",{name:"Relacionados"})).toBeNull();
    fireEvent.click(editarNaCarta());
    const editor = screen.getByRole("dialog", { name: /^Editar (registro|NPC)$/ });
    const descricao = (await within(editor).findByLabelText("Descrição compartilhada")) as HTMLTextAreaElement;
    fireEvent.change(descricao, { target: { value: `Vive em @[Daggerford](${cidade})` } });
    fireEvent.click(within(editor).getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: /^Editar (registro|NPC)$/ })).toBeNull());
    await waitFor(() => expect(carta().getAllByRole("button", { name: /^Daggerford(?: |$)/ })).toHaveLength(2));
    expect(pagina().textContent).not.toContain("@[");
    fireEvent.click(carta().getAllByRole("button", { name: /^Daggerford(?: |$)/ })[1]);
    expect(await carta().findByRole("heading", { name: "Daggerford", level: 1 })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Voltar na aba" }));
    expect(await carta().findByRole("heading", { name: "Edric Voss", level: 1 })).toBeTruthy();
  });
  it("Vincular registro fica na edição, onde também se remove um vínculo comum", async () => {
    const codex = codexDemo(true, "ca");
    const cidade = await codex.save("ca", null, 0, { category: "location", systemId: "dnd5e-2014", title: "Daggerford" });
    const id = await npc(codex);
    await codex.link("ca", id, cidade, { kind: "related", label: "Relacionado", inverse: "Relacionado" });
    await mount("mestre", codex);
    await abrirRegistro("Personagens", "Edric Voss");
    expect(carta().queryByRole("button", { name: "Vincular registro" })).toBeNull();
    expect(carta().queryByRole("button", { name: /^Remover vínculo/ })).toBeNull();
    fireEvent.click(editarNaCarta());
    const editor = within(screen.getByRole("dialog", { name: /^Editar (registro|NPC)$/ }));
    expect(await editor.findByRole("button", { name: /Relacionados \(1\)/ })).toBeTruthy();
    expect(editor.getByRole("button", { name: "Vincular registro" })).toBeTruthy();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    fireEvent.click(await editor.findByRole("button", { name: "Remover vínculo com Daggerford" }));
    expect(await codex.links("ca",id)).toHaveLength(1);
    fireEvent.click(editor.getByRole('button',{name:'Cancelar'}));
    expect(await codex.links("ca",id)).toHaveLength(1);
  });
  it("aviso discreto quando o texto revelado cita o próprio nome oculto; o texto não muda", async () => {
    const codex = codexDemo(true, "ca");
    const descricao = [{ type: "paragraph", content: [{ type: "text", text: "Todos no porto temem edric vóss." }] }];
    const id = await codex.save("ca", null, 0, { category: "npc", systemId: "dnd5e-2014", title: "Edric Voss", description: descricao, fields: { nickname: "O Corvo", history: "Nada consta." } });
    await mount("mestre", codex);
    await abrirRegistro("Personagens", "Edric Voss");
    await gerenciar();
    const aviso = () => janela().queryByRole("note");
    expect(aviso()).toBeNull();   // nada liberado ainda
    nivel("Relatado");
    marcar("História");
    expect(aviso()).toBeNull();
    marcar("Descrição");
    expect(aviso()!.textContent).toMatch(/aparece no texto liberado em: Descrição\. O texto não será alterado\./);
    marcar("Nome verdadeiro");
    expect(aviso()).toBeNull();
    marcar("Nome verdadeiro");
    await salvarConhecimento();
    expect((await codex.list("ca")).find((x) => x.id === id)!.description).toEqual(descricao);
  });
  it("imagem da carta amplia sem fechar a carta; criatura sem imagem revelada não oferece ampliação ao jogador", async () => {
    const codex = codexDemo(true, "ca");
    await codex.save("ca", null, 0, { category: "monster", systemId: "dnd5e-2014", definitionId: "goblin", title: "Goblin da mesa" });
    await mount("mestre", codex);
    fireEvent.click(portal("Bestiário"));
    fireEvent.change(await screen.findByLabelText("Pesquisar no Compêndio"), { target: { value: "goblin" } });
    fireEvent.click(await screen.findByRole("button", { name: /^Goblin da mesa / }));
    await screen.findByRole("navigation", { name: "Seções da ficha" });
    const ficha = pagina();
    fireEvent.click(within(await within(ficha).findByRole("navigation", { name: "Seções da ficha" })).getByRole("button", { name: "Identidade" }));
    await carta().findByRole("button", { name: "Mais ações da criatura" });
    fireEvent.click((await carta().findAllByRole("button", { name: "Ampliar imagem de Goblin da mesa" })).at(-1)!);
    fireEvent.keyDown(screen.getByRole("dialog", { name: "Imagem ampliada: Goblin da mesa" }), { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: /^Imagem ampliada/ })).toBeNull();
    expect(carta().getByRole("button", { name: "Mais ações da criatura" })).toBeTruthy();   // a página continua aberta
    // na prévia sem a imagem revelada não existe imagem para ampliar
    await gerenciar();
    nivel("Relatado"); marcar("Nome verdadeiro");
    await salvarConhecimento();
    await alternarPrevia();
    await abrirRegistro('Bestiário','Goblin da mesa');
    const previa=pagina();
    expect(within(previa).queryByRole('button',{name:/^Ampliar imagem/})).toBeNull();
    expect(previa.querySelector('img')).toBeNull();
  });
  it("fichas de NPC (0022): adicionar cópia de um modelo, trocar com confirmação e remover sem perder a identidade", async () => {
    const codex = codexDemo(true, "ca"), definir = vi.spyOn(codex, "definirFichaNpc" as never) as unknown as { mock: { calls: unknown[][] } };
    await npc(codex);
    const [original] = await codex.list("ca");
    await mount("mestre", codex);
    await abrirRegistro("Personagens", "Edric Voss");
    fireEvent.click(acaoCarta("Adicionar ficha"));
    const ficha = () => within(screen.getByRole("dialog", { name: "Ficha de Edric Voss" }));
    expect(ficha().queryByRole("button", { name: "Remover ficha" })).toBeNull();
    fireEvent.click(ficha().getByRole("button", { name: "Modelo do Bestiário" }));
    fireEvent.change(await ficha().findByLabelText("Buscar monstro"), { target: { value: "goblin" } });
    fireEvent.click(await ficha().findByRole("button", { name: "Vincular Goblin do Bestiário" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Ficha de Edric Voss" })).toBeNull());
    const [salvo] = await codex.list("ca"), propria = `custom-npc-${salvo.id}`;
    expect(salvo.combatDefinitionId).toBe(propria);
    // associar a ficha NÃO cria outro NPC: um único registro, o mesmo id, a identidade intacta (nome, alcunha, campos)
    expect(await codex.list("ca")).toHaveLength(1);
    expect(salvo.id).toBe(original.id);
    expect([salvo.title, salvo.fields]).toEqual([original.title, original.fields]);
    expect((await codex.definitions!("ca")).map(d => [d.definitionId, d.baseId])).toEqual([[propria, "goblin"]]);
    // o mesmo registro passa a mostrar a ficha, aberta na aba Ficha, sem trocar de interface
    const abas = () => within(screen.getByRole("navigation", { name: "Seções da ficha" })).getAllByRole("button").map(x => x.textContent);
    await screen.findByRole("navigation", { name: "Seções da ficha" });
    expect(abas()).toEqual(["Ficha", "Habilidades", "Inventário", "Identidade"]);
    expect(screen.getByRole("region", { name: "Atributos" })).toBeTruthy();
    expect(screen.getAllByRole("heading", { name: "Edric Voss", level: 1 }).length).toBeGreaterThan(0);   // o cabeçalho do NPC e o da ficha
    fireEvent.click(carta().getByRole("button", { name: "Mais ações do NPC" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Gerenciar ficha" }));
    expect(await screen.findByText("Ficha de criatura própria")).toBeTruthy();
    const remover = () => ficha().getByRole("button", { name: "Remover ficha" }) as HTMLButtonElement;
    // escolher não exige marcar nada antes; nada muda até a confirmação no final
    expect(remover().disabled).toBe(false);
    const chamadas = definir.mock.calls.length;
    fireEvent.click(ficha().getByRole("button", { name: "Modelo do Bestiário" }));
    fireEvent.change(await ficha().findByLabelText("Buscar monstro"), { target: { value: "orc" } });
    fireEvent.click(await ficha().findByRole("button", { name: "Vincular Orc do Bestiário" }));
    const confirmacao = () => within(ficha().getByRole("group", { name: "Confirmar alteração da ficha" }));
    expect(confirmacao().getByText(/Modelo do Bestiário: Orc/)).toBeTruthy();
    fireEvent.click(confirmacao().getByRole("button", { name: "Voltar" }));
    expect(definir.mock.calls.length).toBe(chamadas);
    expect((await codex.list("ca"))[0].combatDefinitionId).toBe(propria);
    fireEvent.click(remover());
    expect(definir.mock.calls.length).toBe(chamadas);
    fireEvent.click(confirmacao().getByRole("button", { name: "Confirmar remoção" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Ficha de Edric Voss" })).toBeNull());
    const [depois] = await codex.list("ca");
    expect(depois).toMatchObject({ id: salvo.id, title: "Edric Voss", fields: salvo.fields });
    expect(depois.combatDefinitionId).toBeUndefined();
    expect(await codex.definitions!("ca")).toEqual([]);
    expect(definir.mock.calls.at(-1)![4]).toMatchObject({ confirmar: true });
    // sem ficha: o mesmo cabeçalho, direto na Identidade, sem barra de abas
    await waitFor(() => expect(screen.queryByRole("navigation", { name: "Seções da ficha" })).toBeNull());
    expect(carta().getByRole("heading", { name: "Edric Voss", level: 1 })).toBeTruthy();
    expect((await carta().findAllByText("Contrabandista")).length).toBeGreaterThan(0);
    expect(carta().getByRole("button", { name: "Editar identidade" })).toBeTruthy();
    expect(acaoCarta("Adicionar ficha")).toBeTruthy();
  });

  it("estado vital: só salva no formulário Editar; o jogador só vê quando revelado, e 'Desconhecido' é um valor", async () => {
    const codex = codexDemo(true, "ca");
    await npc(codex);
    await mount("mestre", codex);
    await abrirRegistro("Personagens", "Edric Voss");
    fireEvent.click(editarNaCarta());
    const editor=within(screen.getByRole("dialog",{name: /^Editar (registro|NPC)$/ }));
    const escolha = await editor.findByRole("combobox", { name: "Estado" }) as HTMLSelectElement;
    expect(escolha.value).toBe("vivo");
    fireEvent.change(escolha, { target: { value: "desconhecido" } });
    expect((await codex.list("ca"))[0].vitalStatus??"vivo").toBe("vivo");
    fireEvent.click(editor.getByRole("button",{name:"Salvar"}));
    await waitFor(async () => expect((await codex.list("ca"))[0].vitalStatus).toBe("desconhecido"));
    const [e] = await codex.list("ca");
    await codex.reveal("ca", e.id, e.version, { visible: true, revealed: ["name"] });
    expect((await codexDemo(false, "ca").list("ca"))[0]).not.toHaveProperty("vitalStatus");
    const [e2] = await codex.list("ca");
    await codex.reveal("ca", e2.id, e2.version, { visible: true, revealed: ["name", "vitalStatus"] });
    expect((await codexDemo(false, "ca").list("ca"))[0].vitalStatus).toBe("desconhecido");
  });

  it('sem a 0023, o estado vital sozinho ainda é gravado; junto de outra mudança, nada é gravado',async()=>{
    const codex:CodexApi={...codexDemo(true,'ca'),edicaoAtomica:async()=>false};await npc(codex);
    const atomica=vi.spyOn(codex,'salvarEdicao' as never),salvar=vi.spyOn(codex,'save');
    await mount('mestre',codex);await abrirRegistro('Personagens','Edric Voss');
    fireEvent.click(editarNaCarta());
    const editor=()=>within(screen.getByRole('dialog',{name: /^Editar (registro|NPC)$/ }));
    fireEvent.change(await editor().findByRole('combobox',{name:'Estado'}),{target:{value:'desconhecido'}});
    fireEvent.change(editor().getByRole('textbox',{name:'Notas do mestre'}),{target:{value:'outra nota'}});
    fireEvent.click(editor().getByRole('button',{name:'Salvar'}));
    expect((await editor().findByRole('alert')).textContent).toContain('salve o estado vital sozinho');
    expect(salvar).not.toHaveBeenCalled();expect((await codex.list('ca'))[0].vitalStatus??'vivo').toBe('vivo');
    fireEvent.change(editor().getByRole('textbox',{name:'Notas do mestre'}),{target:{value:'SEGREDO'}});
    fireEvent.click(editor().getByRole('button',{name:'Salvar'}));
    await waitFor(async()=>expect((await codex.list('ca'))[0].vitalStatus).toBe('desconhecido'));
    expect(atomica).not.toHaveBeenCalled();expect(salvar).not.toHaveBeenCalled();
  });

  it('NPC criado em Personagens fica salvo sem ficha: nenhuma janela de ficha se impõe e há acesso ao registro', async () => {
    const codex = codexDemo(true, 'ca');
    await renderApp({ codex, registros: registrosEmMemoria("mestre"), api: { list: async () => ({ ok: true, data: [{ role: 'mestre', campaign }] }) } as unknown as CampaignApi });
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Menu principal' })).getByRole('button', { name: 'Personagens' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Criar/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Criar NPC' }));
    const editor = within(await screen.findByRole('dialog'));
    fireEvent.change(editor.getByRole('textbox', { name: 'Nome' }), { target: { value: 'Mira sem ficha' } });
    fireEvent.click(editor.getByRole('button', { name: /^(Salvar|Criar)/ }));
    // abre direto a página do NPC (sem aviso intermediário), com as abas internas (Comércio só aparece quando há)
    const abas = within(await screen.findByRole('navigation', { name: /Páginas de Mira sem ficha/ }));
    expect(abas.getAllByRole('button').map(x => x.textContent)).toEqual(['Sobre', 'Inventário']);
    expect(screen.queryByRole('dialog', { name: /^Ficha de/ })).toBeNull();
    expect((await codex.list('ca')).map(e => e.title)).toEqual(['Mira sem ficha']);
    // sem ficha: nenhuma aba mecânica; adicionar a ficha fica no mesmo menu do cabeçalho
    expect(abas.queryByRole('button', { name: 'Ficha' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Mais ações do NPC' }));
    expect(screen.getByRole('menuitem', { name: 'Adicionar ficha' })).toBeTruthy();
  });

  it('vínculo escolhido na criação, sem a 0023: cancelar não cria nada; salvar grava o registro e o vínculo', async () => {
    const codex: CodexApi = { ...codexDemo(true, 'ca'), edicaoAtomica: async () => false };
    await codex.save('ca', null, 0, { category: 'location', systemId: 'dnd5e-2014', title: 'Vila do Vau', description: [], fields: {} });
    await renderApp({ codex, registros: registrosEmMemoria('mestre'), api: { list: async () => ({ ok: true, data: [{ role: 'mestre', campaign }] }) } as unknown as CampaignApi });
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Menu principal' })).getByRole('button', { name: 'Personagens' }));
    const abrir = async () => {
      fireEvent.click(await screen.findByRole('button', { name: 'Criar' }));
      fireEvent.click(screen.getByRole('menuitem', { name: 'Criar NPC' }));
      const editor = within(await screen.findByRole('dialog'));
      fireEvent.change(editor.getByRole('textbox', { name: 'Nome' }), { target: { value: 'Taberneira' } });
      fireEvent.click(editor.getByRole('button', { name: 'Mais campos' }));
      fireEvent.click(editor.queryByRole('button', { name: '+ Relacionar alguém' }) ?? editor.getByRole('button', { name: 'Vincular registro' }));
      if (!editor.queryByRole('group', { name: 'Vincular registro' })) fireEvent.click(editor.getByRole('button', { name: 'Vincular registro' }));
      const painel = within(editor.getByRole('group', { name: 'Vincular registro' }));
      expect(screen.getAllByRole('dialog')).toHaveLength(1);   // nada de janela sobre janela
      fireEvent.click(await painel.findByRole('button', { name: /Vila do Vau/ }));
      fireEvent.change(painel.getByRole('combobox', { name: 'Tipo de relação' }), { target: { value: 'resident:a' } });
      expect(painel.queryByRole('option', { name: 'Membro de' })).toBeNull();
      fireEvent.click(painel.getByRole('button', { name: 'Vincular' }));
      return editor;
    };
    fireEvent.click((await abrir()).getByRole('button', { name: 'Cancelar' }));
    if (screen.queryByRole('alertdialog')) fireEvent.click(screen.getByRole('button', { name: /Descartar/ }));
    expect(await codex.list('ca')).toHaveLength(1);
    fireEvent.click((await abrir()).getByRole('button', { name: 'Salvar' }));
    await waitFor(async () => expect(await codex.list('ca')).toHaveLength(2));
    const npc = (await codex.list('ca')).find(e => e.title === 'Taberneira')!;
    await waitFor(async () => expect((await codex.links('ca', npc.id)).map(l => [l.title, l.relation])).toEqual([['Vila do Vau', 'Reside em']]));
  });

  it('naturalidade num campo só: escolher vincula ao salvar; texto novo não cria registro; apagar desfaz o vínculo', async () => {
    const codex = codexDemo(true, 'ca'); await npc(codex);
    const vila = await codex.save('ca', null, 0, { category: 'location', systemId: 'dnd5e-2014', title: 'Valebruma', description: [], fields: { type: 'Vila' } });
    await codex.save('ca', null, 0, { category: 'location', systemId: 'dnd5e-2014', title: 'Vale do Copo', description: [], fields: { type: 'Taverna' } });
    await mount('mestre', codex); await abrirRegistro('Personagens', 'Edric Voss');
    const abrirEditor = () => { fireEvent.click(editarNaCarta()); return within(screen.getByRole('dialog', { name: /^Editar (registro|NPC)$/ })); };
    const salvar = async (e: ReturnType<typeof abrirEditor>) => { fireEvent.click(e.getByRole('button', { name: 'Salvar' })); await waitFor(() => expect(screen.queryByRole('dialog', { name: /^Editar (registro|NPC)$/ })).toBeNull()); };
    const doNpc = async () => (await codex.links('ca', (await codex.list('ca')).find(x => x.title === 'Edric Voss')!.id)).map(l => [l.kind, l.targetId]);
    let e = abrirEditor();
    let campo = await e.findByRole('combobox', { name: 'Naturalidade' });
    fireEvent.change(campo, { target: { value: 'vale' } });
    const lista = within(e.getByRole('listbox', { name: 'Locais cadastrados: Naturalidade' }));
    expect(lista.queryByRole('option', { name: /Vale do Copo/ })).toBeNull();   // taverna não é naturalidade
    expect(lista.getByRole('option', { name: /Usar “vale” como texto livre/ })).toBeTruthy();
    fireEvent.click(lista.getByRole('option', { name: /Valebruma/ }));
    expect(await doNpc()).toEqual([]);   // nada antes de salvar
    await salvar(e);
    await waitFor(async () => expect(await doNpc()).toEqual([['originates', vila]]));
    // texto livre substitui o vínculo ao salvar e não cria registro
    const total = (await codex.list('ca')).length;
    e = abrirEditor(); campo = await e.findByRole('combobox', { name: 'Naturalidade' });
    await waitFor(() => expect((campo as HTMLInputElement).value).toBe('Valebruma'));
    fireEvent.change(campo, { target: { value: 'Uma aldeia sem nome' } });
    expect(await doNpc()).toEqual([['originates', vila]]);
    await salvar(e);
    await waitFor(async () => expect(await doNpc()).toEqual([]));
    expect((await codex.list('ca')).length).toBe(total);
    expect((await codex.list('ca')).find(x => x.title === 'Edric Voss')!.fields!.birthplace).toBe('Uma aldeia sem nome');
  });

  it('morte exige confirmação e cancelar o editor preserva o estado vital',async()=>{
    const codex=codexDemo(true,'ca');await npc(codex);await mount('mestre',codex);await abrirRegistro('Personagens','Edric Voss');
    fireEvent.click(editarNaCarta());
    const editor=()=>within(screen.getByRole('dialog',{name: /^Editar (registro|NPC)$/ }));
    fireEvent.change(await editor().findByRole('combobox',{name:'Estado'}),{target:{value:'morto'}});
    const responder=async(botao:string)=>fireEvent.click(within(await screen.findByRole('dialog',{name:'Confirmar morte'})).getByRole('button',{name:botao}));
    fireEvent.click(editor().getByRole('button',{name:'Salvar'}));
    await responder('Cancelar');expect((await codex.list('ca'))[0].vitalStatus??'vivo').toBe('vivo');
    fireEvent.click(editor().getByRole('button',{name:'Cancelar'}));
    fireEvent.click(editarNaCarta());
    expect((await editor().findByRole('combobox',{name:'Estado'}) as HTMLSelectElement).value).toBe('vivo');
    fireEvent.change(editor().getByRole('combobox',{name:'Estado'}),{target:{value:'morto'}});
    fireEvent.click(editor().getByRole('button',{name:'Salvar'}));await responder('Confirmar morte');
    await waitFor(()=>expect(screen.queryByRole('dialog',{name: /^Editar (registro|NPC)$/ })).toBeNull());
    expect((await codex.list('ca'))[0].vitalStatus).toBe('morto');
  });

  it("NPC com ficha de combate abre direto na ficha; a ficha reutiliza a criatura e mostra a identidade", async () => {
    // banco ainda sem a 0022: o vínculo antigo continua como era
    const codex: CodexApi = { ...codexDemo(true, "ca"), bancoDeNpcs: undefined, vidas: undefined, gravarVida: undefined, definirFichaNpc: undefined };
    await npc(codex);
    await mount("mestre", codex);
    await abrirRegistro("Personagens", "Edric Voss");
    expect(carta().queryByRole("button", { name: "Ver ficha" })).toBeNull();
    fireEvent.click(carta().getByRole("button", { name: "Mais ações do NPC" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Vincular ficha de combate" }));
    const janela = screen.getByRole("dialog", { name: "Ficha de combate de Edric Voss" });
    fireEvent.change(await within(janela).findByLabelText("Buscar monstro"), { target: { value: "goblin" } });
    fireEvent.click(await within(janela).findByRole("button", { name: "Vincular Goblin do Bestiário" }));
    // vinculada a ficha, o registro já a mostra, sem botão intermediário
    const secoes = within(await screen.findByRole("navigation", { name: "Seções da ficha" }));
    expect(secoes.getAllByRole("button").map((x) => x.textContent)).toEqual(["Ficha", "Habilidades", "Inventário", "Identidade"]);
    expect(screen.getAllByRole("heading", { name: "Edric Voss", level: 1 }).length).toBeGreaterThan(0);   // o cabeçalho do NPC e o da ficha
    expect(screen.getByRole("region", { name: "Atributos" })).toBeTruthy();
    fireEvent.click(secoes.getByRole("button", { name: "Identidade" }));
    expect(await screen.findByText("Contrabandista")).toBeTruthy();
  });
  it("Bestiário do mestre: o clique abre a ficha na própria aba, com a narrativa na aba Identidade; na prévia, nada técnico", async () => {
    const codex = codexDemo(true, "ca");
    await codex.save("ca", null, 0, { category: "monster", systemId: "dnd5e-2014", definitionId: "troll", title: "Troll", fields: { habitat: "Pântanos" }, sheet: [{ k: "hp", l: "Pontos de vida", v: "84 (8d10)" }] });
    await mount("mestre", codex);
    fireEvent.click(portal("Bestiário"));
    fireEvent.change(await screen.findByLabelText("Pesquisar no Compêndio"), { target: { value: "troll" } });
    const abasAntes = document.querySelectorAll(".flexlayout__tab_button").length;
    fireEvent.click((await screen.findAllByRole("button", { name: /^Troll / }))[0]);
    await screen.findByRole("navigation", { name: "Seções da ficha" });
    const janela = pagina();
    const secoes = within(await within(janela).findByRole("navigation", { name: "Seções da ficha" }));
    expect(secoes.getAllByRole("button").map((x) => x.textContent)).toEqual(["Ficha", "Habilidades", "Identidade"]);
    expect(within(janela).getByRole("region", { name: "Atributos" })).toBeTruthy();
    fireEvent.click(secoes.getByRole("button", { name: "Identidade" }));
    expect(await within(janela).findByText("Pântanos")).toBeTruthy();
    expect(document.querySelectorAll(".flexlayout__tab_button")).toHaveLength(abasAntes);   // trocou a página da aba, sem abrir outra
    await alternarPrevia();
    fireEvent.click(portal("Bestiário"));
    expect(screen.queryByRole("navigation", { name: "Seções da ficha" })).toBeNull();
    expect(document.body.textContent).not.toMatch(/Classe de Armadura|Pontos de vida|ND \d/);
  });
  it("jogador com aba restaurada de criatura não recebe ficha técnica, mesmo com a criatura revelada", async () => {
    localStorage.setItem(storageKey({ user: me.id, campaign: "ca", device: "navegador" }),
      JSON.stringify({ version: 2, layout: { type: "row", children: [{ type: "tabset", children: [{ type: "tab", id: "monstro:goblin" }] }] } }));
    await renderApp({ codex: api([row({ definitionId: "goblin" })]), api: { list: async () => ({ ok: true, data: [{ role: "jogador", campaign }] }) } as CampaignApi });
    expect(await screen.findByText(/A ficha técnica é exclusiva do mestre/)).toBeTruthy();
    expect(screen.queryByRole("navigation", { name: "Seções da ficha" })).toBeNull();
    expect(document.body.textContent).not.toMatch(/Classe de Armadura|Pontos de vida/);
  });
  it("criar item gera só a definição da campanha: não se registra mais como Descoberta", async () => {
    const codex = codexDemo(true, "ca");
    await mount("mestre", codex);
    fireEvent.click(within(screen.getByRole('group', { name: 'Áreas do Compêndio' })).getByRole('button', { name: 'Regras' }));
    fireEvent.click(portal("Itens"));
    fireEvent.click(await screen.findByRole("button", { name: "Criar item" }));
    const janela = screen.getByRole("dialog", { name: "Novo item" });
    fireEvent.change(within(janela).getByLabelText("Nome em português"), { target: { value: "Chave do Corvo" } });
    fireEvent.change(within(janela).getByLabelText(/^Descrição e efeitos/), { target: { value: "Abre o entreposto" } });
    expect(within(janela).queryByLabelText("Registrar como descoberta")).toBeNull();
    fireEvent.click(within(janela).getByRole("button", { name: "Salvar" }));
    expect(await screen.findByRole("heading", { name: "Chave do Corvo" })).toBeTruthy();
    const [definicao] = await codex.definitions!("ca");
    expect(definicao).toBeTruthy();
    expect(await codex.list("ca")).toEqual([]);
  });
  it("item personalizado identificado aparece ao jogador em Regras → Itens; o não revelado e o não identificado ficam fora", async () => {
    const definicao = (id: string, nome: string, mask?: boolean) => ({ kind: "item" as const, definitionId: id, version: 1, mask, data: { definition: { id, en: "Custom", nome, categoria: "equipamento", raridade: "mundano" } } });
    const codex = { ...api([row({ category: "item", definitionId: "custom-revelado", title: "Chave revelada" })]),
      definitions: vi.fn(async () => [definicao("custom-revelado", "Chave revelada"), definicao("custom-possuido", "Chave apenas possuida"), definicao("unid-abc", "Chave estranha", true)]) };
    await mount("jogador", codex);
    fireEvent.click(within(screen.getByRole('group', { name: 'Áreas do Compêndio' })).getByRole('button', { name: 'Regras' }));
    fireEvent.click(portal("Itens"));
    fireEvent.change(screen.getByLabelText("Pesquisar no Compêndio"), { target: { value: "chave" } });
    expect(await screen.findByRole("button", { name: /^Chave revelada$/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Chave apenas possuida/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Chave estranha/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Criar item" })).toBeNull();
  });
  it("mestre entrega um item como não identificado com a aparência escolhida", async () => {
    const codex = { ...api(), definitions: vi.fn(async () => []), grantItem: vi.fn(async () => {}) };
    const fonte = { listar: vi.fn(async () => ({ ok: true as const, data: [{ id: "pj1", nome: "Lyra", classe: "Ladina", nivel: 3, alcunha: null, descricao: null, retratoUrl: null }] })) };
    await mount("mestre", codex, fonte as unknown as FonteAventureiros);
    fireEvent.click(within(screen.getByRole('group', { name: 'Áreas do Compêndio' })).getByRole('button', { name: 'Regras' }));
    fireEvent.click(portal("Itens"));
    fireEvent.change(screen.getByLabelText("Pesquisar no Compêndio"), { target: { value: "espada longa" } });
    fireEvent.click((await screen.findAllByRole("button", { name: /^Espada longa$/ }))[0]);
    fireEvent.click(await screen.findByRole("button", { name: "Entregar a um personagem" }));
    const janela = screen.getByRole("dialog", { name: /^Entregar / });
    await within(janela).findByRole("option", { name: "Lyra" });
    fireEvent.change(within(janela).getByLabelText("Personagem"), { target: { value: "pj1" } });
    fireEvent.click(within(janela).getByRole("radio", { name: "Não identificado" }));
    fireEvent.change(within(janela).getByLabelText("Nome aparente"), { target: { value: "Lâmina antiga" } });
    fireEvent.click(within(janela).getByRole("button", { name: "Entregar" }));
    // sucesso: a janela fecha sozinha e o aviso discreto confirma
    expect(await screen.findByText("Entregue a Lyra.")).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: /^Entregar / })).toBeNull();
    expect(codex.grantItem).toHaveBeenCalledWith("ca", "pj1", "longsword", 1, { nome: "Lâmina antiga", descricao: "" }, expect.any(String));
  });
});

