// @vitest-environment jsdom
/** Loot na Iniciativa: o mesmo andamento da página do encontro, com a entrega única no servidor. O servidor é testado no banco local. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const distribuirLoot = vi.fn(async (..._a: unknown[]) => ({ encounterVersion: 8 }));
const distribuirLote = vi.fn(async (..._a: unknown[]) => ({ encounterVersion: 12 }));
const distribuirOrigens = vi.fn(async (..._a: unknown[]) => ({ encounterVersion: 16 }));
const bauId = "00000000-0000-4000-8000-000000000089";
const estoqueDoBau = { id: bauId, name: "Baú vinculado", kind: "deposito", noteId: null, locationId: null,
  items: [{ id: "corda", itemId: "rope-hempen-50-feet", customName: "Corda de cânhamo", quantity: 2 }], coins: { gp: 4 }, prices: {}, version: 1 };

const apiDoTeste = {
  distribuirLoot, distribuirLote, distribuirOrigens, movimentacao: async () => true, holders: async () => [],
  armazenamentos: async () => true, distribuirRecipientes: async () => true, todosOsDepositos: async () => [estoqueDoBau],
};
vi.mock("./compendio/conhecimento", async original => ({
  ...(await original<typeof import("./compendio/conhecimento")>()),
  useCodexApi: () => apiDoTeste,
  useConhecimento: () => ({ items: [{ id: "d1", category: "discovery", title: "Carta lacrada", visible: false, revealed: [], fields: { type: "Carta" } }] }),
}));
vi.mock("./compendio/consulta", async original => ({ ...(await original<typeof import("./compendio/consulta")>()), useIdentidades: () => ({ items: [{ id: "darius", nome: "Darius" }, { id: "lydia", nome: "Lydia" }] }) }));
vi.mock("./compendio/dadosDaCampanha", async original => ({ ...(await original<typeof import("./compendio/dadosDaCampanha")>()), useBancoDeItens: () => true }));
vi.mock("./CampaignsContext", async original => ({ ...(await original<typeof import("./CampaignsContext")>()), useCampaigns: () => ({ active: { campaign: { id: "c" }, role: "mestre" } }) }));
vi.mock("./catalogue/campanha", async original => ({ ...(await original<typeof import("./catalogue/campanha")>()), useVersaoCatalogo: () => 0 }));

import { EncontroPagina } from "./EncontroPagina";
import { marcarEnviado, sincronizarComCombate } from "./estadoEncontro";
import { alterarPv, combateVazio, enviarParaCombate } from "./combate";
import { LootDoCombate } from "./LootEncontro";
import { JanelaDistribuicao } from "./itens/Distribuicao";
import type { Encontro } from "./combate";
import type { LinhaLoot } from "./loot";

const linha = (id: string, extra: Partial<LinhaLoot>): LinhaLoot => ({ id, lootId: id, origem: { tipo: "recompensa" }, nome: id, quantidade: 1, coletada: 0, distribuida: 0, ...extra });
const encontro: Encontro = { id: "e1", nome: "Emboscada", participantes: [], atual: { criaturas: [], loot: [
  linha("Ouro", { moeda: "gp", quantidade: 30 }), linha("Tocha", { itemId: "torch", quantidade: 5 }), linha("Anel", { itemId: "ring-of-protection" }), linha("Carta", { nome: "Carta lacrada", descobertaId: "d1" }),
  linha("Corda", { itemId: "abacus", quantidade: 3, coletada: 2, distribuida: 2, entregue: 2 }),
] } };
const coleta = { pronto: true, versao: () => 7, reler: vi.fn() };
const linhaDe = (nome: RegExp) => within(screen.getByRole("listitem", { name: nome }));

beforeEach(() => { distribuirLoot.mockClear(); distribuirLote.mockClear(); distribuirOrigens.mockClear(); });
const abrirDistribuicao = (...nomes: RegExp[]) => {
  if (!screen.queryByRole("group", { name: "Tesouro" })) fireEvent.click(screen.getByRole("button", { name: /Tesouro do combate/ }));
  const entrar = screen.queryByRole("button", { name: "Selecionar itens" });
  if (entrar) fireEvent.click(entrar);
  for (const n of nomes) fireEvent.click(linhaDe(n).getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Distribuir" }));
  return within(screen.getByRole("dialog", { name: "Distribuir tesouro" }));
};
afterEach(cleanup);

describe("loot na Iniciativa", () => {
  it("vem recolhido; só o item mágico pede identificação; documento, item comum e moedas não", () => {
    render(<LootDoCombate encontros={[encontro]} salvar={() => {}} coleta={coleta}/>);
    expect(screen.queryByRole("list")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tesouro do combate (5 a distribuir)" }));
    const dAnel = abrirDistribuicao(/Anel/);
    fireEvent.click(dAnel.getByRole("button", { name: "Ações de Anel" })); fireEvent.click(screen.getByRole("menuitem", { name: "Configurar identificação" }));   // as opções ficam sob demanda
    expect(dAnel.getByRole("radio", { name: "Não identificado" })).toBeTruthy();
    fireEvent.click(within(screen.getByRole("dialog", { name: "Distribuir tesouro" })).getByRole("button", { name: "Cancelar" }));
    fireEvent.click(within(screen.getByRole("group", { name: "Seleção" })).getByRole("button", { name: "Cancelar" }));
    expect(abrirDistribuicao(/Carta/, /Tocha/, /peças de ouro/).queryByRole("radio")).toBeNull();
  });
  it("distribui itens e moedas a pessoas diferentes numa só confirmação, com a versão dos encontros, e relê depois", async () => {
    render(<LootDoCombate encontros={[encontro]} salvar={() => {}} coleta={coleta}/>);
    const j = abrirDistribuicao(/peças de ouro/, /Tocha/, /Anel/, /Carta/);
    const confirmar = j.getByRole("button", { name: "Confirmar distribuição" }) as HTMLButtonElement;
    expect(confirmar.disabled).toBe(true);   // falta o destinatário de cada item
    fireEvent.change(j.getByRole("spinbutton", { name: "Quantidade de Tocha" }), { target: { value: "2" } });
    fireEvent.change(j.getByLabelText("Destinatário de Tocha"), { target: { value: "lydia" } });
    fireEvent.change(j.getByLabelText("Destinatário de Carta lacrada"), { target: { value: "darius" } });
    fireEvent.change(j.getByLabelText("Destinatário geral"), { target: { value: "lydia" } });   // define para todos...
    fireEvent.change(j.getByLabelText("Destinatário de Carta lacrada"), { target: { value: "darius" } });   // ...e o ajuste individual vale depois
    fireEvent.click(within(j.getByRole("group", { name: "Quem recebe moedas" })).getByRole("checkbox", { name: "Lydia" }));
    expect(j.getByText(/Lydia recebe: 30 PO/)).toBeTruthy();
    fireEvent.click(j.getByRole("button", { name: "Selecionar todos os destinatários" }));
    expect(j.getByText(/Cada personagem: 15 PO/)).toBeTruthy();
    expect(j.getByText(/Nada permanece na origem/)).toBeTruthy();
    await waitFor(() => expect(confirmar.disabled).toBe(false));
    fireEvent.click(confirmar);
    await waitFor(() => expect(distribuirLote).toHaveBeenCalledTimes(1));
    expect(distribuirLoot).not.toHaveBeenCalled();
    expect(distribuirLote.mock.calls[0][0]).toBe("c");
    expect(distribuirLote.mock.calls[0][1]).toMatchObject({ encontroId: "e1", versao: 7, entradas: [
      expect.objectContaining({ linhaId: "Tocha", destino: "lydia", quantidade: 2, mask: null }),
      expect.objectContaining({ linhaId: "Anel", destino: "lydia", quantidade: 1, mask: expect.objectContaining({ nome: "Anel" }) }),
      expect.objectContaining({ linhaId: "Carta", destino: "darius", quantidade: 1, mask: null }),
      expect.objectContaining({ linhaId: "Ouro", destino: "darius", quantidade: 15 }),
      expect.objectContaining({ linhaId: "Ouro", destino: "lydia", quantidade: 15 }),
    ] });
    await waitFor(() => expect(coleta.reler).toHaveBeenCalled());
  });
  it("divide as unidades de um item entre personagens sem passar do que resta, e as moedas deixam a sobra no tesouro", async () => {
    render(<LootDoCombate encontros={[encontro]} salvar={() => {}} coleta={coleta}/>);
    const j = abrirDistribuicao(/Tocha/, /peças de ouro/);
    fireEvent.click(j.getByRole("button", { name: "Ações de Tocha" })); fireEvent.click(screen.getByRole("menuitem", { name: "Dividir entre destinatários" }));
    fireEvent.click(screen.getByRole("button", { name: "Dividir" }));   // 5 em 2 partes: 3 e 2
    const qtd = j.getAllByRole("spinbutton", { name: "Quantidade de Tocha" }) as HTMLInputElement[];
    fireEvent.change(qtd[0], { target: { value: "99" } });
    expect(qtd.map(q => q.value)).toEqual(["3", "2"]);
    fireEvent.change(qtd[0], { target: { value: "99" } });
    expect(qtd[0].value).toBe("3");   // 5 disponíveis, 2 já reservadas na outra parte
    fireEvent.change(j.getAllByLabelText("Destinatário de Tocha")[0], { target: { value: "darius" } });
    fireEvent.change(j.getAllByLabelText("Destinatário de Tocha")[1], { target: { value: "lydia" } });
    fireEvent.click(j.getByRole("button", { name: "Selecionar todos os destinatários" }));
    fireEvent.click(j.getByLabelText(/Dividir igualmente/)); fireEvent.click(j.getByLabelText(/Dividir igualmente/));
    fireEvent.click(j.getByLabelText("Lydia"));   // só Darius recebe moedas
    expect(j.getByText(/Nada permanece na origem|Permanecem na origem/)).toBeTruthy();
    await waitFor(() => expect((j.getByRole("button", { name: "Confirmar distribuição" }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(j.getByRole("button", { name: "Confirmar distribuição" }));
    await waitFor(() => expect(distribuirLote).toHaveBeenCalledTimes(1));
    const e = (distribuirLote.mock.calls[0][1] as { entradas: { linhaId: string; destino: string; quantidade: number }[] }).entradas;
    expect(e.filter(x => x.linhaId === "Tocha").map(x => [x.destino, x.quantidade])).toEqual([["darius", 3], ["lydia", 2]]);
    expect(e.filter(x => x.linhaId === "Ouro").map(x => [x.destino, x.quantidade])).toEqual([["darius", 30]]);
  });
  it("mantém a janela aberta e bloqueia a confirmação se uma origem for esgotada em outra sessão", () => {
    const { rerender } = render(<LootDoCombate encontros={[encontro]} salvar={() => {}} coleta={coleta}/>);
    abrirDistribuicao(/Tocha/);
    const atual = { ...encontro, atual: { ...encontro.atual!, loot: encontro.atual!.loot!.map(l =>
      l.id === "Tocha" ? { ...l, distribuida: l.quantidade } : l) } };
    rerender(<LootDoCombate encontros={[atual]} salvar={() => {}} coleta={coleta}/>);
    const janela = within(screen.getByRole("dialog", { name: "Distribuir tesouro" }));
    expect(janela.getByText(/O tesouro mudou/)).toBeTruthy();
    expect((janela.getByRole("button", { name: "Confirmar distribuição" }) as HTMLButtonElement).disabled).toBe(true);
  });
  it("o que já foi para um inventário não pode ser desfeito pelo registro; sem nuvem, vale o registro manual", () => {
    const { unmount } = render(<LootDoCombate encontros={[encontro]} salvar={() => {}} coleta={coleta}/>);
    fireEvent.click(screen.getByRole("button", { name: /Tesouro do combate/ }));
    expect(linhaDe(/Corda/).queryByRole("button", { name: /Desfazer distribuição/ })).toBeNull();
    unmount();
    render(<LootDoCombate encontros={[encontro]} salvar={() => {}}/>);
    fireEvent.click(screen.getByRole("button", { name: /Tesouro do combate/ }));
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(linhaDe(/Tocha/).getByRole("button", { name: "Distribuir Tocha" })).toBeTruthy();
    expect(linhaDe(/Carta/).getByText(/exige os encontros salvos/)).toBeTruthy();
  });
});

it("distribui a instância derrotada e permite selecionar explicitamente o tesouro do grupo", () => {
  const preparado: Encontro = {
    id: "covil", nome: "Covil", recompensas: [{ id: "moedas", moeda: "gp", nome: "Ouro", quantidade: 20 }],
    participantes: Array.from({ length: 5 }, (_, i) => ({
      id: `g${i}`, nome: `Goblin ${i + 1}`, quantidade: 1, pv: 7,
      loot: [{ id: "espada", itemId: "shortsword", nome: "Espada curta", quantidade: 1 }],
    })),
  };
  const combate = enviarParaCombate(combateVazio(), preparado);
  const primeiro = combate.combatentes.find(c => c.nome === "Goblin 1")!;
  const enc = sincronizarComCombate(marcarEnviado(preparado, preparado), alterarPv(combate, primeiro.id, -7));
  const noop = () => {};
  render(<EncontroPagina enc={enc} coleta={coleta} salvar={noop} voltar={noop} enviar={noop} sincronizar={noop}
    duplicarAtual={noop} duplicar={noop} excluir={noop}/>);
  
  expect(within(screen.getByRole("listitem", { name: "Goblin 1" })).getByText("PV 0/7")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Distribuir tesouro de Goblin 2" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Tesouro de Goblin 1" }));
  fireEvent.click(screen.getByRole("button", { name: "Distribuir tesouro de Goblin 1" }));
  const individual = within(screen.getByRole("dialog", { name: "Distribuir tesouro" }));
  expect(individual.getByText(/disponível · Goblin 1/)).toBeTruthy();
  fireEvent.click(individual.getByRole("button", { name: "Cancelar" }));
  fireEvent.click(within(screen.getByRole("dialog", { name: "Tesouro de Goblin 1" })).getByRole("button", { name: "Fechar" }));
  fireEvent.click(screen.getByRole("button", { name: /^Distribuir tesouro$/ }));
  expect((screen.getByRole("button", { name: "Continuar para distribuição (0)" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole("checkbox", { name: "Distribuir o tesouro de Goblin 1" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Distribuir o tesouro de tesouro geral" }));
  fireEvent.click(screen.getByRole("button", { name: "Continuar para distribuição (2)" }));
  const coletivo = within(screen.getByRole("dialog", { name: "Distribuir tesouro" }));
  expect(coletivo.getByText(/disponível · Goblin 1/)).toBeTruthy();
  expect(coletivo.queryByText(/disponível · Goblin 5/)).toBeNull();
  expect(coletivo.getByRole("region", { name: "Moedas" })).toBeTruthy();
});

it("seleciona o recipiente vinculado e o tesouro geral na mesma distribuição direta", async () => {
  const enc: Encontro = { id: "covil", nome: "Covil", participantes: [], armazenamentos: [bauId],
    atual: { criaturas: [], loot: [linha("Tocha", { itemId: "torch", quantidade: 5 })] } };
  const noop = () => {};
  render(<EncontroPagina enc={enc} coleta={coleta} salvar={noop} voltar={noop} enviar={noop} sincronizar={noop}
    duplicarAtual={noop} duplicar={noop} excluir={noop}/>);
  fireEvent.click(screen.getByRole("button", { name: /^Distribuir tesouro$/ }));
  fireEvent.click(await screen.findByRole("checkbox", { name: "Distribuir o tesouro de Baú vinculado" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Distribuir o tesouro de tesouro geral" }));
  expect(screen.queryByRole("button", { name: /^Coletar / })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Continuar para distribuição (3)" }));
  const janela = within(screen.getByRole("dialog", { name: "Distribuir tesouro" }));
  expect(janela.getByText(/disponíveis · Baú vinculado/)).toBeTruthy();
  fireEvent.change(janela.getByLabelText("Destinatário geral"), { target: { value: "lydia" } });
  fireEvent.change(janela.getByLabelText("Destinatário de Tocha"), { target: { value: "darius" } });
  fireEvent.click(janela.getByRole("button", { name: "Selecionar todos os destinatários" }));
  fireEvent.click(janela.getByRole("button", { name: "Confirmar distribuição" }));
  await waitFor(() => expect(distribuirOrigens).toHaveBeenCalledTimes(1));
  expect(distribuirLote).not.toHaveBeenCalled();
  expect(distribuirOrigens.mock.calls[0][1]).toMatchObject({ entradas: expect.arrayContaining([
    expect.objectContaining({ linhaId: "Tocha", destino: "darius" }),
    expect.objectContaining({ origemPersistente: expect.objectContaining({ id: bauId, item: "corda" }), destino: "lydia" }),
    expect.objectContaining({ origemPersistente: expect.objectContaining({ id: bauId, moeda: "gp" }), destino: "darius" }),
  ]) });
});

it("registra 18 e 16 em um lote e abre a distribuição apenas das instâncias derrotadas", () => {
  const materiais = [
    { id: "presas", nome: "Presas", quantidade: 2, cd: 15 },
    { id: "quitina", nome: "Quitina", quantidade: 2, cd: 15 },
    { id: "seda", nome: "Seda", quantidade: 2, cd: 18 },
    { id: "glandula", nome: "Glândula", quantidade: 1, cd: 20 },
  ];
  const original: Encontro = { id: "floresta", nome: "Floresta", participantes: [1, 2, 3, 4].map(n => ({
    id: `a${n}`, nome: `Aranha ${n}`, quantidade: 1, pv: 26, loot: materiais,
  })) };
  const inicial = marcarEnviado(original, original);
  let enc: Encontro = { ...inicial, atual: { ...inicial.atual!, criaturas: inicial.atual!.criaturas.map((c, i) =>
    i < 2 ? { ...c, pv: 0, situacao: "derrotada" } : c) } };
  const noop = () => {};
  const tela = () => <EncontroPagina enc={enc} coleta={coleta}
    salvar={e => { enc = e; vista.rerender(tela()); }} voltar={noop} enviar={noop} sincronizar={noop} duplicarAtual={noop} duplicar={noop} excluir={noop}/>;
  const vista = render(tela());
  fireEvent.click(screen.getByRole("button", { name: "Selecionar criaturas" }));
  fireEvent.click(screen.getByRole("button", { name: "Selecionar todos" }));
  fireEvent.click(screen.getByRole("button", { name: "Obter materiais (2)" }));
  const janela = within(screen.getByRole("dialog", { name: "Obter materiais" }));
  fireEvent.change(janela.getByLabelText("Resultado de Aranha 1"), { target: { value: "18" } });
  fireEvent.change(janela.getByLabelText("Resultado de Aranha 2"), { target: { value: "16" } });
  expect(janela.getByText("4× Presas")).toBeTruthy();
  expect(janela.getByText("4× Quitina")).toBeTruthy();
  expect(janela.getByText("2× Seda")).toBeTruthy();
  fireEvent.click(janela.getByRole("button", { name: "Registrar resultados" }));
  expect(enc.atual?.criaturas.map(c => c.resultadosObtencao)).toEqual([[18], [16], undefined, undefined]);
  expect(screen.queryByRole("button", { name: /Obter materiais/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Distribuir tesouro das selecionadas" }));
  const distribuir = within(screen.getByRole("dialog", { name: "Distribuir tesouro" }));
  expect(distribuir.getAllByRole("row", { name: /4 disponíveis/ })).toHaveLength(2);   // as duas criaturas derrotadas têm os mesmos materiais: quatro linhas viram duas
  expect(distribuir.queryByText(/Glândula|Aranha 3|Aranha 4/)).toBeNull();
});

it("Iniciativa: 'Distribuir tudo' leva tesouro geral e recipiente numa só operação, com quantidade parcial e moedas divididas sem sobra criada", async () => {
  const enc: Encontro = { id: "covil", nome: "Covil", participantes: [], armazenamentos: [bauId],
    atual: { criaturas: [], loot: [linha("Tocha", { itemId: "torch", quantidade: 5 })] } };
  render(<LootDoCombate encontros={[enc]} salvar={() => {}} coleta={coleta}/>);
  fireEvent.click(screen.getByRole("button", { name: /Tesouro do combate/ }));
  fireEvent.click(await screen.findByRole("button", { name: "Distribuir tudo de Covil" }));
  const janela = within(await screen.findByRole("dialog", { name: "Distribuir tesouro" }));
  fireEvent.change(janela.getByLabelText("Quantidade de Tocha"), { target: { value: "3" } });   // parcial: sobram 2
  fireEvent.change(janela.getByLabelText("Destinatário de Tocha"), { target: { value: "darius" } });
  fireEvent.change(janela.getByLabelText("Destinatário de Corda de cânhamo"), { target: { value: "lydia" } });
  fireEvent.click(janela.getByRole("button", { name: "Confirmar distribuição" }));
  await waitFor(() => expect(distribuirOrigens).toHaveBeenCalledTimes(1));
  const entradas = (distribuirOrigens.mock.calls[0][1] as { entradas: { linhaId: string; destino: string; quantidade: number; operacao: string; origemPersistente?: { moeda?: string } }[] }).entradas;
  expect(entradas.find(e => e.linhaId === "Tocha")).toMatchObject({ destino: "darius", quantidade: 3 });
  const moedas = entradas.filter(e => e.origemPersistente?.moeda === "gp");
  expect(moedas.reduce((n, e) => n + e.quantidade, 0)).toBeLessThanOrEqual(4);   // nunca cria moedas
  expect(new Set(entradas.map(e => e.operacao)).size).toBe(entradas.length);   // uma operação idempotente por entrega
});

describe("distribuição coletiva de várias origens", () => {
  const de = (id: string, criatura: string, extra: Partial<LinhaLoot>) => linha(id, { origem: { tipo: "criatura", criaturaId: criatura }, ...extra });
  const linhas = [de("t1", "c1", { itemId: "torch", quantidade: 2 }), de("t2", "c2", { itemId: "torch", quantidade: 2 }), de("a1", "c1", { itemId: "abacus", quantidade: 1 }),
    de("r1", "c1", { itemId: "ring-of-protection" }), de("r2", "c2", { itemId: "ring-of-protection", baseItemId: "outro" })];
  const nomes: Record<string, string> = { c1: "Aranha 1", c2: "Aranha 2" };
  const abrir = () => { render(<JanelaDistribuicao encontroId="e" linhas={linhas} nomeDe={l => l.nome} origemDe={l => nomes[(l.origem as { criaturaId: string }).criaturaId]} subtitulo="Ninho" coleta={coleta} onFechar={() => {}} onConcluido={() => {}}/>); return within(screen.getByRole("dialog", { name: "Distribuir tesouro" })); };
  it("agrupa equivalentes (soma e origens), separa exemplares diferentes e permite desagrupar", () => {
    const j = abrir();
    expect(j.getAllByRole("row").length).toBe(1 + 4);   // cabeçalho + (tochas juntas, ábaco, anel, anel com outra base)
    expect(j.getByText(/4 disponíveis/)).toBeTruthy(); expect(j.getByText(/2 origens/)).toBeTruthy();
    fireEvent.click(j.getByRole("button", { name: /2 origens/ }));
    expect(j.getByText("Aranha 1: 2 unidades")).toBeTruthy();
    fireEvent.click(j.getByLabelText("Agrupar itens idênticos"));
    expect(j.getAllByRole("row").length).toBe(1 + 5);
  });
  it("exemplares com aparência ou descrição diferentes não se fundem, e a identificação escolhida vale por linha", () => {
    const outras = [de("p1", "c1", { itemId: "torch", quantidade: 1 }), de("p2", "c2", { itemId: "torch", quantidade: 1, imageId: "img-2" }), de("p3", "c2", { itemId: "torch", quantidade: 1, descricao: "Chamuscada" }), de("p4", "c1", { itemId: "torch", quantidade: 1 })];
    render(<JanelaDistribuicao encontroId="e" linhas={outras} nomeDe={l => l.nome} origemDe={l => nomes[(l.origem as { criaturaId: string }).criaturaId]} subtitulo="Ninho" coleta={coleta} onFechar={() => {}} onConcluido={() => {}}/>);
    const j = within(screen.getByRole("dialog", { name: "Distribuir tesouro" }));
    expect(j.getAllByRole("row").length).toBe(1 + 3);   // p1+p4 juntos; p2 e p3 separados
  });
  it("confirma só o que tem destinatário e consome as origens em ordem", async () => {
    const j = abrir();
    expect((j.getByRole("button", { name: "Confirmar distribuição" }) as HTMLButtonElement).disabled).toBe(true);   // ninguém escolhido ainda
    fireEvent.change(j.getAllByRole("combobox", { name: /^Destinatário de / })[0], { target: { value: "darius" } });
    fireEvent.change(j.getAllByRole("spinbutton", { name: /Quantidade de/ })[0], { target: { value: "3" } });
    await waitFor(() => expect((j.getByRole("button", { name: "Confirmar distribuição" }) as HTMLButtonElement).disabled).toBe(false));   // os demais itens ficam na origem
    fireEvent.click(j.getByRole("button", { name: "Confirmar distribuição" }));
    await waitFor(() => expect(distribuirLote).toHaveBeenCalledTimes(1));
    const e = (distribuirLote.mock.calls[0][1] as { entradas: { linhaId: string; destino: string; quantidade: number }[] }).entradas;
    expect(e.map(x => [x.linhaId, x.destino, x.quantidade])).toEqual([["t1", "darius", 2], ["t2", "darius", 1]]);
  });
});
