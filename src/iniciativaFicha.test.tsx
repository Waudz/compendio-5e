// @vitest-environment jsdom
import { abrirAvulso, abrirBusca, removerCombatente, adicionarDaJanela, comecarCombate } from "../tests/combate-ui";
// Integração combate x ficha: o combate mostra e altera os PV DA FICHA (fonte única, na hora); remover e finalizar não gravam nada a mais,
// e o acesso é exclusivo do mestre.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { VERSION_2014, sheet2014 } from "./criador/regras-2014";
import { fichasEmMemoria, novoBancoFichas, type BancoFichas } from "./fichasMemoria";
import type { CharacterDraft } from "./rules/character-domain";

let escopo: { user: { id: string } | null; active: { role: "mestre" | "jogador"; campaign: { id: string; name: string } } | null } = { user: { id: "u1" }, active: { role: "mestre", campaign: { id: "c1", name: "Véu Negro" } } };
vi.mock("./AuthContext", () => ({ useAuth: () => ({ user: escopo.user }) }));
vi.mock("./CampaignsContext", () => ({ useCampaigns: () => ({ active: escopo.active }) }));
import { AventureirosContext } from "./AventureirosContext";
import { IniciativaPanel } from "./Iniciativa";
import { RegistrosProvider } from "./RegistrosContext";

const draft = (patch: Partial<CharacterDraft> = {}): CharacterDraft => ({
  id: "p1", name: "Lydia", catalogueVersion: VERSION_2014, ruleset: "5e-2014", classId: "fighter", raceId: "human", backgroundId: "acolyte", level: 1,
  baseAbilities: { str: 15, dex: 12, con: 14, int: 10, wis: 12, cha: 8 }, decisions: [], inventory: [], currentHp: 0, temporaryHp: 0, spentResources: {}, ...patch,
});
const MAX = sheet2014(draft()).maxHp;   // 12
let banco: BancoFichas;
const personagens = { listar: async () => ({ ok: true as const, data: [{ id: "p1", nome: "Lydia", classe: "Guerreira", nivel: 1 }, { id: "p2", nome: "Toran", classe: "Guerreiro", nivel: 1 }] }) };
const montar = () => render(<AventureirosContext.Provider value={personagens}><RegistrosProvider api={null} fichas={fichasEmMemoria("u1", banco)}><IniciativaPanel/></RegistrosProvider></AventureirosContext.Provider>);
const fichaDe = (id: string) => banco.fichas.find(f => f.id === id)!;
const abrirSeletor = async () => { await screen.findByRole("button", { name: "Adicionar combatentes" }); abrirBusca("Personagens"); fireEvent.focus(await screen.findByLabelText("Buscar combatentes")); await screen.findByRole("checkbox", { name: "Selecionar Lydia (personagem)" }); };

beforeEach(() => {
  localStorage.clear(); escopo = { user: { id: "u1" }, active: { role: "mestre", campaign: { id: "c1", name: "Véu Negro" } } };
  banco = novoBancoFichas(); banco.campanhas = { c1: { mestre: "u1", jogadores: ["u2"] } };
  banco.fichas.push({ id: "p1", campaignId: "c1", ownerId: "u2", revision: 1, draft: draft({ currentHp: 5, temporaryHp: 3 }), updatedAt: "" });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("adicionar personagem: PV carregados da ficha", () => {
  it("traz PV atuais e máximos automaticamente (sem digitar nada)", async () => {
    montar(); await abrirSeletor();
    await adicionarDaJanela("Lydia (personagem)"); await screen.findByLabelText("Iniciativa de Lydia"); comecarCombate();
    expect((await screen.findByLabelText("PV de Lydia")).textContent).toBe(`PV 5/${MAX}`);
  });
  it("aventureiros entram pela janela Adicionar combatentes: Selecionar todos, Limpar seleção, uma inclusão só e quem já está some da lista", async () => {
    banco.fichas.push({ id: "p2", campaignId: "c1", ownerId: "u2", revision: 1, draft: draft({ id: "p2", name: "Toran", currentHp: 7 }), updatedAt: "" });
    montar(); await abrirSeletor();
    expect(screen.queryByRole("button", { name: "Incluir aventureiros" })).toBeNull();   // nada duplicado na página
    const todos = screen.getByRole("button", { name: "Selecionar todos os aventureiros" });
    fireEvent.click(todos);
    expect((screen.getByRole("checkbox", { name: "Selecionar Toran (personagem)" }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Limpar seleção de aventureiros" }));
    expect((screen.getByRole("checkbox", { name: "Selecionar Toran (personagem)" }) as HTMLInputElement).checked).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Selecionar todos os aventureiros" }));
    fireEvent.click(screen.getByRole("button", { name: "Adicionar 2 ao combate" }));
    await waitFor(() => expect((screen.getByLabelText("Iniciativa de Toran") as HTMLInputElement).disabled).toBe(false));
    expect(screen.getByText("Faltam 2 iniciativas.")).toBeTruthy();
    abrirBusca("Personagens");
    expect(await screen.findByText("Todos os aventureiros já estão no combate.")).toBeTruthy();
    expect(screen.queryByRole("checkbox", { name: "Selecionar Lydia (personagem)" })).toBeNull();
  });
  it("personagem sem ficha guiada: bloqueia inclusão e não oferece PV manual", async () => {
    montar(); await abrirSeletor();
    expect(screen.queryByLabelText(/PV máximo manual/)).toBeNull();
    await adicionarDaJanela("Toran (personagem)");
    expect(await screen.findByText(/Não foi possível adicionar Toran/)).toBeTruthy();
    expect(screen.getByText("Escolha quem vai ao combate.")).toBeTruthy();   // ninguém entrou
  });
  it("sem rede ao ler a ficha: bloqueia inclusão e avisa", async () => {
    montar(); await abrirSeletor(); banco.rede.caida = true;
    await adicionarDaJanela("Lydia (personagem)");
    expect(await screen.findByText(/Não foi possível adicionar Lydia/)).toBeTruthy();
    expect(screen.queryByLabelText("PV de Lydia")).toBeNull();
    expect(screen.getByText("Escolha quem vai ao combate.")).toBeTruthy();
  });
});

describe("a ficha é atualizada durante o combate, não ao finalizar", () => {
  const comDano = async () => {
    montar(); await abrirSeletor(); await adicionarDaJanela("Lydia (personagem)"); await screen.findByLabelText("Iniciativa de Lydia"); comecarCombate();
    await screen.findByRole("button", { name: "Definir PV temporários de Lydia" });
    fireEvent.change(screen.getByLabelText("Quantidade de dano ou cura de Lydia"), { target: { value: "5" } }); fireEvent.click(screen.getByRole("button", { name: "Causar dano a Lydia" }));
    await waitFor(() => expect(fichaDe("p1").draft.currentHp).toBe(3));   // 3 temporários absorvem primeiro
  };
  const finalizar = () => { fireEvent.click(screen.getByRole("button", { name: "Mais ações do combate" })); fireEvent.click(screen.getByRole("button", { name: /Finalizar combate/ })); fireEvent.click(screen.getByRole("button", { name: "Finalizar" })); };
  it("o dano consome os temporários e grava só o estado vital, sem avançar a revisão", async () => {
    await comDano();
    expect(fichaDe("p1").draft).toMatchObject({ name: "Lydia", temporaryHp: 0 }); expect(fichaDe("p1").revision).toBe(1);
    expect(screen.getByLabelText("PV de Lydia").textContent).toBe(`PV 3/${MAX}`);
  });
  it("finalizar não grava nada a mais e a ficha permanece como no fim do combate, mesmo sem rede", async () => {
    await comDano(); const antes = JSON.stringify(banco.fichas); banco.rede.caida = true;
    finalizar();
    expect(await screen.findByText("Nenhum combatente ainda")).toBeTruthy();
    expect(JSON.stringify(banco.fichas)).toBe(antes);
  });
  it("remover e adicionar de novo traz os PV atuais da ficha, sem confirmações", async () => {
    await comDano(); const conf = vi.spyOn(window, "confirm");
    removerCombatente("Lydia"); expect(await screen.findByText("Nenhum combatente ainda")).toBeTruthy();
    abrirBusca("Personagens"); fireEvent.focus(screen.getByLabelText("Buscar combatentes"));
    await adicionarDaJanela("Lydia (personagem)"); await screen.findByLabelText("Iniciativa de Lydia"); comecarCombate();
    expect((await screen.findByLabelText("PV de Lydia")).textContent).toBe(`PV 3/${MAX}`); expect(conf).not.toHaveBeenCalled();
  });
  it("recarregar o combate mostra o que está na ficha, não a cópia antiga do combate", async () => {
    await comDano(); await fichasEmMemoria("u2", banco).alterarVitais("p1", { tipo: "cura", valor: 4, maximo: MAX }, "op-x");
    cleanup(); montar();
    await waitFor(() => expect(screen.getByLabelText("PV de Lydia").textContent).toBe(`PV 7/${MAX}`));
  });
  it("monstros e combatentes avulsos não tocam em nenhuma ficha", async () => {
    montar(); await screen.findByText("Nenhum combatente ainda");
    abrirAvulso(); fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Goblin" } }); fireEvent.change(screen.getByLabelText("PV (opcional)"), { target: { value: "7" } });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar" })); comecarCombate(); await screen.findByLabelText("PV de Goblin");
    const antes = JSON.stringify(banco.fichas);
    finalizar(); await screen.findByText("Nenhum combatente ainda");
    expect(JSON.stringify(banco.fichas)).toBe(antes);
  });
});

describe("acesso exclusivo do mestre", () => {
  it("jogador não vê a Iniciativa nem lê fichas por ela", async () => {
    escopo = { user: { id: "u2" }, active: { role: "jogador", campaign: { id: "c1", name: "Véu Negro" } } };
    const carregar = vi.spyOn(fichasEmMemoria("u2", banco), "carregar");
    render(<AventureirosContext.Provider value={personagens}><RegistrosProvider api={null} fichas={fichasEmMemoria("u2", banco)}><IniciativaPanel/></RegistrosProvider></AventureirosContext.Provider>);
    expect(await screen.findByText(/Somente o mestre da campanha pode acessar este módulo/)).toBeTruthy();
    expect(screen.queryByText("Adicionar personagem da campanha")).toBeNull(); expect(screen.queryByRole("button", { name: /Finalizar combate/ })).toBeNull();
    expect(carregar).not.toHaveBeenCalled();
  });
});

describe("combate ativo sem participantes", () => {
  it("continua podendo ser finalizado; só o que depende de um turno fica desabilitado", async () => {
    montar(); await abrirSeletor(); await adicionarDaJanela("Lydia (personagem)"); await screen.findByLabelText("Iniciativa de Lydia"); comecarCombate();
    await screen.findByLabelText("PV de Lydia");
    removerCombatente("Lydia"); await screen.findByText("Nenhum combatente ainda");
    // sem ninguém, o combate volta à preparação: não há turnos, só dá para finalizar
    expect(screen.queryByRole("button", { name: "Próximo turno" })).toBeNull();
    expect((screen.getByRole("button", { name: "Iniciar combate" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Finalizar combate" })); fireEvent.click(screen.getByRole("button", { name: "Finalizar" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Finalizar" })).toBeNull());
  });
});
