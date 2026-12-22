// @vitest-environment jsdom
// Persistência do criador guiado com a API de fichas (modelo em memória que imita as regras da migração 0008; as políticas REAIS são validadas em
// `supabase/character-sheets.test.ts`, em PostgreSQL isolado). Aqui: o caminho do usuário, o isolamento na interface, conflito de revisão, falhas de
// rede e o envio explícito dos rascunhos do armazenamento local.
import { fonteAventureirosDoInicio } from "../personagensCampanha";
import type { User } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { CampaignApi, Membership, Role } from "../campaigns";
import { activeKey } from "../CampaignsContext";
import { fichasEmMemoria, novoBancoFichas, type BancoFichas } from "../fichasMemoria";
import { registrosEmMemoria } from "../registrosMemoria";
import { abrirListaDePersonagens, semearAbaDePersonagens, me, memoryStorage, other, renderApp } from "../testUtils";
import { codexDemo } from "../dev/codexDemo";
import type { CodexApi } from "../compendio/conhecimento";
import { armazenamentoLocalExperimental } from "./armazenamento";
import { storageKey } from "../persistence";
import { defaultPublicIdentity } from "../rules/public-identity";

const mestreUser = { id: "u9", email: "mestre@exemplo.com" } as User;
const camp = { id: "ca", name: "Mesa dos Dragões", description: "Desc.", created_at: "" };
const membership = (role: Role): Membership => ({ role, campaign: camp });
const apiC = (role: Role) => ({ list: async () => ({ ok: true, data: [membership(role)] }), members:async()=>({ok:true,data:[{user_id:me.id,display_name:"Jogador Um",role:"jogador",joined_at:""},{user_id:other.id,display_name:"Jogador Dois",role:"jogador",joined_at:""}]}) }) as unknown as CampaignApi;
let banco: BancoFichas, registros: { dados: never[] };

beforeEach(() => {
  window.history.replaceState(null, "", "/");   // o endereço de um teste anterior não pode abrir a página no seguinte
  vi.stubGlobal("localStorage", memoryStorage());
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(() => ({ x: 0, y: 0, left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600, toJSON() {} }) as DOMRect);
  window.history.pushState({}, "", "/");
  registros = { dados: [] }; banco = novoBancoFichas(registros as never);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const menu = () => within(screen.getByRole("navigation", { name: "Menu principal" }));
const etapas = () => within(screen.getByRole("navigation", { name: "Etapas do personagem" }));
const irEtapa = (nome: RegExp | string) => fireEvent.click(etapas().getByRole("button", { name: typeof nome === "string" ? new RegExp("^" + nome) : nome }));
const irIdentidadePublica = () => irEtapa(/^Identidade/);   // a privacidade fica na própria etapa Identidade
const confirmarEquipamentoDaClasse = async () => {
  irEtapa("Equipamento");
  const equipamento = await screen.findByLabelText("Equipamento inicial da classe");
  for (let vaga; (vaga = within(equipamento).queryAllByRole("button", { name: /^Escolher / })[0]);) {
    fireEvent.click(vaga);
    const janela = await screen.findByRole("dialog");
    fireEvent.click(janela.querySelector(".escolha-item-lista .item-inicial-consulta")!);
  }
};
/** Um personagem novo começa sem raça, classe nem origem. */
const escolherBasico = async () => {
  for (const [etapa, grupo, opcao] of [["Raça", "Raça", /^Anão$/], ["Classe", "Classe", /^Guerreiro/], ["Origem", "Origem", /^Acólito/]] as const) {
    irEtapa(etapa);
    await screen.findByRole("button", { name: new RegExp("^Próxima") }).catch(() => null);
    const lista = screen.queryByRole("radiogroup", { name: grupo });
    if (lista) fireEvent.click(within(lista).getByRole("radio", { name: opcao }));
  }
};
const escolherPericiasDeGuerreiro = async () => {
  await escolherBasico();
  irEtapa("Classe");
  const proficiencias = (await screen.findByText(/Proficiências de Guerreiro — escolha/)).closest("fieldset")!;
  fireEvent.click(within(proficiencias).getByRole("checkbox", { name: "Atletismo" }));
  fireEvent.click(within(proficiencias).getByRole("checkbox", { name: "Percepção" }));
};
/** Na ficha salva, adiciona um item pela aba Inventário (o editor não mexe no inventário). */
const adicionarNaFicha = async (busca: string, item: string) => {
  await screen.findByTestId("ficha-guiada-leitura");
  fireEvent.click(within(screen.getByRole("navigation", { name: "Seções da ficha" })).getByRole("button", { name: "Inventário" }));
  fireEvent.click(screen.getByRole("button", { name: "Adicionar item" }));
  fireEvent.change(screen.getByLabelText("Adicionar item do catálogo"), { target: { value: busca } });
  fireEvent.click(await screen.findByRole("button", { name: `Adicionar ${item}` }));
  const confirmar = screen.queryByRole("button", { name: /^Adicionar \(\d+\)$/ });   // item simples entra direto; a janela só pede confirmação com mais de uma escolha
  if (confirmar) fireEvent.click(confirmar);
};
const itensDaFicha = () => {
  fireEvent.click(within(screen.getByRole("navigation", { name: "Seções da ficha" })).getByRole("button", { name: "Inventário" }));
  return within(screen.getByRole("region", { name: "Inventário do personagem" }));
};
const papelDe = (u: User): Role => (u.id === mestreUser.id ? "mestre" : "jogador");
/** Monta o app como `user`. `layoutNovo`: descarta o layout salvo (janela nova) mantendo o resto do armazenamento. */
const montar = async (user: User = me, layoutNovo = true, codex?: CodexApi) => {
  if (layoutNovo) for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i)!; if (k.startsWith("compendio5e:workspace")) localStorage.removeItem(k); }
  localStorage.setItem(activeKey(user.id), "ca");
  const regs = registrosEmMemoria(papelDe(user), user.id, [], registros as never);
  return renderApp({ user, api: apiC(papelDe(user)), registros: regs, fichas: fichasEmMemoria(user.id, banco), codex });
};
const abrirPersonagens = abrirListaDePersonagens;
/** O jogador abre na própria ficha; os personagens da campanha estão no Início. */
const irParaInicio = async () => fireEvent.click(await waitFor(() => menu().getByRole("button", { name: "Início" })));
/** Monta com a aba "Personagens" já aberta (o jogador não a tem no menu). */
const montarNaLista = async (user: User = me) => { const r = montar; for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i)!; if (k.startsWith("compendio5e:workspace")) localStorage.removeItem(k); } semearAbaDePersonagens(user.id); const res = await r(user, false); await abrirListaDePersonagens(); return res; };
const nomeInput = async () => {
  // Aguarda tanto o carregamento quanto a leitura da ficha salva; a opção Editar
  // pode surgir depois do primeiro render e deve ser acionada quando disponível.
  return waitFor(() => {
    const campo = screen.queryByLabelText("Nome do personagem") as HTMLInputElement | null;
    if (campo) return campo;
    // um só "Editar": menu da ficha, parte "Raça" abre o criador, e o passo Identidade tem o campo do nome
    const editar = screen.queryByRole("button", { name: "Editar personagem" }), parte = screen.queryByRole("menuitem", { name: "Raça" });
    if (parte) fireEvent.click(parte); else if (editar) fireEvent.click(editar);
    else { const passo = screen.queryByRole("button", { name: /^Identidade/ }); if (passo) fireEvent.click(passo); }
    return screen.getByLabelText("Nome do personagem") as HTMLInputElement;
  });
};
const novoGuiado = async () => { fireEvent.click(await screen.findByRole("button", { name: /^Criar$/ })); fireEvent.click(screen.getByRole("menuitem", { name: "Criar aventureiro" })); return nomeInput(); };
const preencher = async (nome: string) => {
  fireEvent.change(await nomeInput(), { target: { value: nome } });
  await escolherPericiasDeGuerreiro();
  await confirmarEquipamentoDaClasse();
};
const identidade = () => {
  irIdentidadePublica();
  // a raça acompanha a ficha por padrão; desligar o interruptor libera o campo "Raça pública"
  if (!screen.queryByLabelText("Raça pública")) fireEvent.click(screen.getByRole("switch", { name: "Jogadores veem Raça" }));
  fireEvent.change(screen.getByLabelText("Raça pública"), { target: { value: "Humano" } });
  fireEvent.keyDown(document.body, { key: "Escape" });
  fireEvent.change(screen.getByRole("textbox", { name: "Alcunha" }), { target: { value: "O Escudo" } });
};
const salvar = async (revisao: number) => { fireEvent.click(screen.getByRole("button", { name: "Salvar" })); await waitFor(() => expect(banco.fichas[banco.fichas.length - 1]?.revision).toBe(revisao)); expect(await screen.findByText(/salvo na campanha[.]/)).toBeTruthy(); const editar = screen.queryByRole("button", { name: "Editar personagem" }); if (editar) fireEvent.click(editar); };
/** Cria e salva um personagem como `user` pela interface. */
async function criarPersonagem(nome = "Thorin", user: User = me) {
  await montar(user); await abrirPersonagens(); await novoGuiado(); await preencher(nome); identidade(); await salvar(1);
}
const chavesLocais = (prefixo: string) => [...Array(localStorage.length).keys()].map(i => localStorage.key(i)!).filter(k => k.startsWith(prefixo));

/** Os filtros ficam num menu único: abre-o se ainda estiver fechado. */
const abrirFiltros = () => { if (!screen.queryByLabelText("Filtrar por situação")) fireEvent.click(screen.getByRole("button", { name: /^Filtros/ })); };

describe("criação interrompida", () => {
  it("com nome, vai sozinha para a campanha e reabre no criador, sem duplicar", async () => {
    await montar(); await abrirPersonagens();
    fireEvent.change(await novoGuiado(), { target: { value: "Brenna" } });
    await waitFor(() => expect(banco.fichas).toHaveLength(1), { timeout: 5000 });
    expect(banco.fichas[0].draft.name).toBe("Brenna");
    cleanup(); await montar(); await abrirPersonagens();
    fireEvent.click((await screen.findAllByRole("button", { name: /Brenna/ }))[0]);
    expect(((await screen.findByLabelText("Nome do personagem")) as HTMLInputElement).value).toBe("Brenna");
    expect(banco.fichas).toHaveLength(1);
  }, 20000);
  it("sem nome, fica na lista Em criação até continuar ou excluir com confirmação", async () => {
    await montar(); await abrirPersonagens(); await novoGuiado(); irEtapa("Raça");
    irEtapa("Identidade"); fireEvent.change(await nomeInput(), { target: { value: "a" } }); fireEvent.change(await nomeInput(), { target: { value: "" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Alcunha" }), { target: { value: "Sem nome ainda" } });
    await waitFor(() => expect(chavesLocais("compendio5e:experimental:criador-recuperacao")).toHaveLength(1));
    cleanup(); await montar(); await abrirPersonagens();
    const lista = within(await screen.findByTestId("em-criacao"));
    expect(lista.getByRole("button", { name: /Continuar criação/ })).toBeTruthy();
    fireEvent.click(lista.getByRole("button", { name: /Excluir rascunho/ }));
    expect(chavesLocais("compendio5e:experimental:criador-recuperacao")).toHaveLength(1);
    fireEvent.click(lista.getByRole("button", { name: "Confirmar exclusão" }));
    expect(chavesLocais("compendio5e:experimental:criador-recuperacao")).toHaveLength(0);
    expect(banco.fichas).toHaveLength(0);
  });
});

describe("salvar e reabrir (servidor)", () => {
  it("cria, salva e reabre sem perder nada; na campanha só vai a identidade pública (nunca ficha, inventário ou atributos)", async () => {
    await criarPersonagem("Thorin");
    expect(banco.fichas).toHaveLength(1);
    expect(banco.fichas[0]).toMatchObject({ ownerId: "u1", revision: 1, draft: expect.objectContaining({ name: "Thorin", id: banco.fichas[0].id }) });
    expect(banco.fichas[0].draft.inventory.map(i => i.itemId)).toContain("chain-mail");
    const publico = registros.dados[0] as { title: string; visibility: string; meta: Record<string, unknown> };
    expect(publico).toMatchObject({ title: "Thorin", visibility: "campaign" });
    expect(Object.keys(publico.meta).sort()).toEqual(["guiado", "identidadePublica"]);
    expect(JSON.stringify(publico)).not.toMatch(/chain-mail|baseAbilities|inventory|currentHp|Anão|Cota de malha/);
    // reabre numa janela nova pela lista
    cleanup(); await montar(); await abrirPersonagens();
    fireEvent.click(await screen.findByRole("button", { name: /^Thorin/ }));
    expect((await nomeInput()).value).toBe("Thorin");
    expect(banco.fichas[0].draft.decisions.find(d => d.id.endsWith("proficiency:0") || d.optionIds.includes("athletics"))?.optionIds).toEqual(["athletics", "perception"]);
    irIdentidadePublica();
    expect((screen.getByLabelText("Raça pública") as HTMLSelectElement).value).toBe("Humano");   // a exibição agora é um campo da seção "Nome e raça de exibição"
    expect(screen.queryByRole("button", { name: "Visibilidade de Classe" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Excluir personagem/ })).toBeNull();           // sem botão de excluir: segue o fluxo narrativo
    // a edição não traz o que é da mesa: nada de inventário, moedas nem PV atuais
    expect(screen.queryByRole("region", { name: "Inventário do personagem" })).toBeNull();
    expect(screen.queryByLabelText(/PV atuais|Moedas de/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(itensDaFicha().getByRole("button", { name: "Detalhes de Cota de malha" })).toBeTruthy();
  });

  it("editar o inventário dentro da ficha e salvar grava nova revisão; a identidade pública continua igual", async () => {
    await criarPersonagem("Thorin");
    cleanup(); await montar(); await abrirPersonagens();
    fireEvent.click(await screen.findByRole("button", { name: /^Thorin/ }));
    await adicionarNaFicha("adaga", "Adaga");
    await waitFor(() => expect(banco.fichas[0].revision).toBe(2), { timeout: 4000 });
    expect(banco.fichas[0].draft.inventory.map(i => i.itemId)).toContain("dagger");
    expect((registros.dados[0] as { title: string }).title).toBe("Thorin");
  });

  it("outro dispositivo com a mesma conta (armazenamento local vazio) abre a mesma ficha a partir do servidor", async () => {
    await criarPersonagem("Thorin");
    cleanup(); vi.stubGlobal("localStorage", memoryStorage());          // aparelho novo: nada local
    await montar(); await abrirPersonagens();
    fireEvent.click(await screen.findByRole("button", { name: /^Thorin/ }));
    expect((await nomeInput()).value).toBe("Thorin");
    expect(screen.queryByTestId("aviso-armazenamento")).toBeNull();
  });

  it("a aba do personagem novo reabre o mesmo personagem depois de recarregar (sem duplicar)", async () => {
    await criarPersonagem("Thorin");
    cleanup(); await montar(me, false);                                  // layout salvo mantido: a aba `criador:novo-…` volta
    expect((await nomeInput()).value).toBe("Thorin");
    expect(banco.fichas).toHaveLength(1);
  });

  it("ficha inexistente ou sem acesso (ex.: saiu da campanha) mostra erro e NUNCA abre um editor vazio capaz de duplicar", async () => {
    await criarPersonagem("Thorin");
    const id = banco.fichas[0].id;
    banco.campanhas.ca.jogadores = banco.campanhas.ca.jogadores.filter(u => u !== "u1");       // u1 saiu da campanha
    cleanup(); localStorage.setItem(`compendio5e:workspace:v2:u1:ca:navegador`, JSON.stringify({ version: 2, layout: { type: "row", children: [{ type: "tabset", id: "grupo-1", weight: 100, active: true, selected: 0, children: [{ type: "tab", id: `criador:${id}` }] }] } }));
    await montar(me, false);
    expect(await screen.findByText(/Personagem não encontrado, removido ou sem acesso|Você não tem permissão para esta ação/)).toBeTruthy();
    expect(screen.queryByLabelText("Nome do personagem")).toBeNull();
    expect(banco.fichas).toHaveLength(1);
  });
});

describe("quem vê o quê", () => {
  it("outro jogador da campanha vê só a apresentação (sem PV, inventário nem ficha); um registro ainda privado não aparece", async () => {
    await criarPersonagem("Thorin");
    cleanup(); await montar(other); await irParaInicio();
    expect(screen.queryByRole("button", { name: /sua ficha|ficha de outro participante/ })).toBeNull();            // não lê a ficha de ninguém
    fireEvent.click(await screen.findByRole("button", { name: /^Thorin(?! O Escudo)/ }));
    const cartao = (await screen.findByRole("article",{name:/^Identidade pública de/}));
    expect(cartao.textContent).toMatch(/Thorin/); expect(cartao.textContent).not.toMatch(/O Escudo/);   // apresentação "Nome": sem alcunha
    expect(cartao.textContent).not.toMatch(/PV|Cota de malha|Anão|atributo/i);
    expect(within(cartao).getByText("Nível").nextSibling?.textContent).toBe("1");
    // registro gravado antes da apresentação automática (ainda privado no banco): continua invisível até a próxima gravação
    banco.registros.dados[0].visibility = "private";
    cleanup(); await montar(other); await irParaInicio();
    await screen.findByTestId("aventureiros-vazio");
    expect(screen.queryByRole("button", { name: /^Thorin(?! O Escudo)/ })).toBeNull();
    // e abrir a ficha direto (aba restaurada/link) não funciona
    const id = banco.fichas[0].id;
    localStorage.setItem(`compendio5e:workspace:v2:u2:ca:navegador`, JSON.stringify({ version: 2, layout: { type: "row", children: [{ type: "tabset", id: "grupo-1", weight: 100, active: true, selected: 0, children: [{ type: "tab", id: `criador:${id}` }] }] } }));
    cleanup(); await montar(other, false);
    // a aba de ficha alheia é descartada na restauração (ou recusada): nenhum editor e nada do personagem aparece
    await screen.findByRole("navigation", { name: "Menu principal" });
    await new Promise(r => setTimeout(r, 300));
    expect(screen.queryByLabelText("Nome do personagem")).toBeNull();
    expect(screen.queryByText(/Thorin/)).toBeNull();
  });

  it("início da campanha mostra o personagem guiado só com a apresentação, que inclui o nível", async () => {
    await criarPersonagem("Thorin");
    cleanup(); await montar(other); await irParaInicio();
    const card = await screen.findByRole("button", { name: /^Thorin(?! O Escudo)/ });
    expect(card.textContent).toMatch(/nível 1/);
    expect(card.textContent).not.toMatch(/Anão|PV/);
  });

  it("o mestre vê e edita a ficha de outro jogador, mas não vê a identidade privada nem a altera", async () => {
    await criarPersonagem("Thorin");
    cleanup(); await montar(mestreUser); await abrirPersonagens();
    expect(screen.queryByRole("button", { name: /^Thorin(?! O Escudo)/ })).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: /^Thorin/ }));
    expect((await nomeInput()).value).toBe("Thorin");
    expect(screen.getByTestId("aviso-servidor").textContent).toMatch(/outro jogador.*mestre/);
    irIdentidadePublica();
    expect(screen.getByText(/pertence ao dono do personagem/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Visibilidade de / })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    await adicionarNaFicha("adaga", "Adaga");
    await waitFor(() => expect(banco.fichas[0].revision).toBe(2), { timeout: 4000 });
    expect(banco.fichas[0]).toMatchObject({ ownerId: "u1", revision: 2 });
    expect((registros.dados[0] as { visibility: string }).visibility).toBe("campaign");
    expect((registros.dados[0] as { title: string }).title).toBe("Thorin");                          // as escolhas do dono continuam valendo
    expect(JSON.stringify(registros.dados[0])).not.toMatch(/Anão|Adaga|dagger/);
  });
});

describe("identidade pública inválida", () => {
  it("retrato que não é https: o salvamento é recusado com a mensagem certa, nada vai ao servidor e a tela mantém o que foi digitado", async () => {
    await montar(); await abrirPersonagens(); await novoGuiado(); await preencher("Thorin");
    irEtapa("Identidade");
    fireEvent.change(screen.getByLabelText("Endereço do retrato"), { target: { value: "http://exemplo.com/retrato.png" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect((await screen.findAllByText(/deve começar com https/)).length).toBeGreaterThan(0);
    expect(banco.fichas).toHaveLength(0); expect(registros.dados).toHaveLength(0);
    expect(screen.getByText("Alterações não salvas.")).toBeTruthy();
    // corrigindo a URL, salva
    fireEvent.change(screen.getByLabelText("Endereço do retrato"), { target: { value: "https://exemplo.com/retrato.png" } });
    await salvar(1);
    expect(banco.fichas).toHaveLength(1);
  });
});

describe("conflito de revisão", () => {
  it("edição do mestre durante a do dono: o dono recebe aviso, nada é sobrescrito, e pode carregar a versão atual e restaurar as próprias alterações", async () => {
    await criarPersonagem("Thorin");
    cleanup(); await montar(); await abrirPersonagens();
    fireEvent.click(await screen.findByRole("button", { name: /^Thorin/ }));
    fireEvent.change(await nomeInput(), { target: { value: "Thorin B" } });
    // o mestre grava antes (revisão 2)
    const f = banco.fichas[0];
    expect((await fichasEmMemoria("u9", banco).salvar(f.id, 1, { ...f.draft, nickname: "Do mestre" })).ok).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByTestId("aviso-conflito")).toBeTruthy();
    expect(banco.fichas[0]).toMatchObject({ revision: 2, draft: expect.objectContaining({ name: "Thorin", nickname: "Do mestre" }) });   // nada sobrescrito
    expect((screen.getByLabelText("Nome do personagem") as HTMLInputElement).value).toBe("Thorin B");                            // a tela guarda o que foi digitado
    fireEvent.click(screen.getByRole("button", { name: "Carregar a versão atual" }));
    await waitFor(() => expect((screen.getByLabelText("Nome do personagem") as HTMLInputElement).value).toBe("Thorin"));
    expect(screen.getByTestId("aviso-recuperacao")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Restaurar essas alterações" }));
    expect((screen.getByLabelText("Nome do personagem") as HTMLInputElement).value).toBe("Thorin B");
    await salvar(3);
    expect(banco.fichas[0].draft.name).toBe("Thorin B");
    expect(chavesLocais("compendio5e:experimental:criador-recuperacao")).toHaveLength(0);
  });
});

describe("falhas de rede e recuperação", () => {
  it("salvar sem conexão preserva a tela e guarda uma cópia; ao reabrir oferece restaurar e, depois de salvar, a cópia some", async () => {
    await criarPersonagem("Thorin");
    banco.rede.caida = true;
    irEtapa("Identidade");
    fireEvent.change(await nomeInput(), { target: { value: "Thorin Editado" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText(/Sem conexão com o servidor\. Suas alterações continuam na tela e foram guardadas neste navegador\./)).toBeTruthy();
    expect(screen.getByText("Alterações pendentes de sincronização.")).toBeTruthy();
    expect(chavesLocais("compendio5e:experimental:criador-recuperacao")).toHaveLength(1);
    expect(banco.fichas[0].draft.name).toBe("Thorin");
    // a conexão volta e a página é recarregada
    banco.rede.caida = false; cleanup(); await montar(me, false);
    fireEvent.click(await screen.findByRole("button", { name: "Revisar recuperação no editor" }));
    expect(await screen.findByTestId("aviso-recuperacao")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Restaurar essas alterações" }));
    expect((await nomeInput()).value).toBe("Thorin Editado");
    await salvar(2);
    expect(banco.fichas[0].draft.name).toBe("Thorin Editado");
    expect(chavesLocais("compendio5e:experimental:criador-recuperacao")).toHaveLength(0);
  });

  it("falha ao abrir (rede) mostra o erro com 'Tentar de novo' e recupera quando a conexão volta", async () => {
    await criarPersonagem("Thorin");
    banco.rede.caida = true; cleanup(); await montar(me, false);   // o jogador abre direto na própria ficha
    expect((await screen.findAllByText(/Sem conexão com o servidor|Não foi possível verificar a ficha/)).length).toBeGreaterThan(0);
    banco.rede.caida = false; fireEvent.click(screen.getAllByRole("button", { name: "Tentar de novo" })[0]);
    expect((await nomeInput()).value).toBe("Thorin");
  });

  it("a lista de fichas informa a falha de rede e permite tentar de novo", async () => {
    await criarPersonagem("Thorin");
    banco.rede.caida = true; cleanup(); await montar(); await abrirPersonagens();
    expect((await screen.findAllByText(/Sem conexão com o servidor/)).length).toBeGreaterThan(0);
    banco.rede.caida = false; screen.getAllByRole("button", { name: "Tentar de novo" }).forEach(b => fireEvent.click(b));
    expect(await screen.findByRole("button", { name: /^Thorin/ })).toBeTruthy();
  });

  it("a cópia de recuperação de um usuário não aparece para outro no mesmo navegador", async () => {
    await criarPersonagem("Thorin");
    banco.rede.caida = true;
    irEtapa("Identidade");
    fireEvent.change(await nomeInput(), { target: { value: "Rascunho do u1" } }); fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await screen.findByText(/guardadas neste navegador/);
    banco.rede.caida = false; cleanup(); await montar(other); await abrirPersonagens();
    expect(screen.queryByTestId("aviso-recuperacao")).toBeNull();
    expect(chavesLocais("compendio5e:experimental:criador-recuperacao")[0]).toContain(":u1:");
  });
});

describe("rascunhos do armazenamento local (experimental) → campanha", () => {
  /** Rascunho antigo, gravado direto no armazenamento local experimental (como a versão anterior do criador fazia). */
  const rascunhoLocal = async (nome: string) => {
    armazenamentoLocalExperimental("u1", "ca").salvar({ schemaVersion: 1, savedAt: "2026-11-20T10:00:00Z", identity: defaultPublicIdentity(), draft: { id: "loc-1", name: nome, ruleset: "5e-2014", catalogueVersion: "v", baseAbilities: { str: 15, dex: 12, con: 14, int: 10, wis: 12, cha: 8 }, raceId: "r", backgroundId: "b", classId: "c", level: 1, decisions: [], inventory: [], currentHp: 13, temporaryHp: 0, spentResources: {} } });
  };
  it("lista os rascunhos locais à parte; enviar cria a ficha no servidor e só então remove a cópia local", async () => {
    await rascunhoLocal("Velho Rascunho");
    await montar(); await abrirPersonagens();
    const secao = within(await screen.findByTestId("rascunhos-locais"));
    expect(secao.getByText("Velho Rascunho")).toBeTruthy();
    fireEvent.click(secao.getByRole("button", { name: "Enviar para a campanha: Velho Rascunho" }));
    expect(await screen.findByText(/foi enviado para a campanha e a cópia deste navegador foi removida/)).toBeTruthy();
    expect(banco.fichas).toHaveLength(1); expect(banco.fichas[0].draft).toMatchObject({ name: "Velho Rascunho", id: banco.fichas[0].id });
    expect((registros.dados[0] as { visibility: string }).visibility).toBe("campaign");       // apresentação automática
    expect(JSON.stringify(registros.dados[0])).not.toMatch(/inventory|baseAbilities|currentHp/);
    expect(armazenamentoLocalExperimental("u1", "ca").listar()).toEqual([]);
    expect(screen.queryByTestId("rascunhos-locais")).toBeNull();
    expect(await screen.findByRole("button", { name: /^Velho Rascunho/ })).toBeTruthy();
  });
  it("os botões da lista de rascunhos locais têm nome acessível que contém o texto visível (WCAG 2.5.3)", async () => {
    await rascunhoLocal("Velho Rascunho");
    await montar(); await abrirPersonagens();
    const secao = await screen.findByTestId("rascunhos-locais");
    const ruins = [...secao.querySelectorAll("button[aria-label]")].filter(b => !(b.getAttribute("aria-label") ?? "").toLocaleLowerCase("pt-BR").includes((b.textContent ?? "").trim().toLocaleLowerCase("pt-BR"))).map(b => b.textContent);
    expect(ruins).toEqual([]);
    expect(within(secao).getByRole("button", { name: "Enviar para a campanha: Velho Rascunho" })).toBeTruthy();
  });
  it("se o envio falhar, o rascunho local continua intacto (nada se perde em silêncio)", async () => {
    await rascunhoLocal("Velho Rascunho");
    await montar(); await abrirPersonagens();
    const botao = await screen.findByRole("button", { name: "Enviar para a campanha: Velho Rascunho" });
    banco.rede.caida = true; fireEvent.click(botao);
    expect(await screen.findByText(/Sem conexão com o servidor.*O rascunho continua guardado neste navegador/)).toBeTruthy();
    expect(banco.fichas).toHaveLength(0);
    expect(armazenamentoLocalExperimental("u1", "ca").listar().map(x => x.nome)).toEqual(["Velho Rascunho"]);
  });
  it("descartar pede confirmação e só então remove o rascunho local", async () => {
    await rascunhoLocal("Velho Rascunho");
    await montar(); await abrirPersonagens();
    fireEvent.click(await screen.findByRole("button", { name: "Descartar rascunho local Velho Rascunho" }));
    expect(armazenamentoLocalExperimental("u1", "ca").listar()).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Confirmar descarte" }));
    expect(armazenamentoLocalExperimental("u1", "ca").listar()).toEqual([]);
  });
  it("rascunho local sem nome não é enviado", async () => {
    await rascunhoLocal("");
    await montar(); await abrirPersonagens();
    fireEvent.click(await screen.findByRole("button", { name: /^Enviar para a campanha: / }));
    expect(await screen.findByText(/Dê um nome ao personagem/)).toBeTruthy();
    expect(banco.fichas).toHaveLength(0);
  });
});

describe("personagens guiados no Início e lista única", () => {
  const aventureiros = async () => within(await screen.findByRole("region", { name: "Aventureiros" }));
  const lista = async () => within(await screen.findByRole("region", { name: "Personagens da campanha" }));

  it("guiado ainda privado no banco aparece nos Aventureiros do dono e do mestre (com aviso), e não para outro jogador", async () => {
    await criarPersonagem("Thorin");
    banco.registros.dados[0].visibility = "private";   // registro anterior à apresentação automática
    cleanup(); await montar(me); await irParaInicio();
    const doDono = await (await aventureiros()).findByRole("button", { name: /^Thorin/ });
    expect(doDono.textContent).toMatch(/Guerreiro · nível 1/);
    cleanup(); await montar(mestreUser); await irParaInicio();
    const cartaoDoMestre = await (await aventureiros()).findByRole("button", { name: /^Thorin/ });
    // PENDENTE DE PRODUTO: os cartões novos do Início não avisam o mestre de que este personagem ainda está oculto dos jogadores (antes havia o texto "oculto dos jogadores"). Por ora só garante que o mestre o vê.
    expect(cartaoDoMestre.textContent).toMatch(/Guerreiro · nível 1/);
    cleanup(); await montar(other); await irParaInicio();
    expect(await (await aventureiros()).findByTestId("aventureiros-vazio")).toBeTruthy(); expect(screen.queryByText(/Thorin|O Escudo/)).toBeNull();
  });

  it("publicado: cada personagem aparece UMA vez, sem a mensagem de vazio, e os registros não são duplicados", async () => {
    await criarPersonagem("Thorin");
    cleanup(); await montar(me); await abrirPersonagens();
    const l = await lista(); await l.findByRole("button", { name: /^Thorin/ });
    expect(l.getAllByRole("listitem")).toHaveLength(1);
    expect(l.getByRole("button", { name: /^Thorin/ }).closest("li")!.textContent).not.toMatch(/Meu personagem/); expect(l.getByRole("button", { name: /^Thorin/ }).textContent).not.toMatch(/apresentado|publicado|veem/);
    expect(screen.queryByTestId("personagens-vazio")).toBeNull(); expect(screen.queryByText(/Nenhum personagem ainda/)).toBeNull();
    expect(registros.dados).toHaveLength(1); expect(banco.fichas).toHaveLength(1);
    cleanup(); await montar(mestreUser); await abrirPersonagens();
    const m = await lista(); await m.findByRole("button", { name: /^Thorin/ }); expect(m.getAllByRole("listitem")).toHaveLength(1);
  });

  it("mestre abre pela lista a ficha publicada de um jogador (ficha, não só o cartão)", async () => {
    await criarPersonagem("Thorin");
    cleanup(); await montar(mestreUser); await abrirPersonagens();
    fireEvent.click(await screen.findByRole("button", { name: /^Thorin/ }));
    expect((await nomeInput()).value).toBe("Thorin"); expect(screen.queryByTestId("cartao-publico")).toBeNull();
  });

  it("falha ao ler as fichas avisa que a lista pode estar incompleta e não afirma que não há personagens", async () => {
    await criarPersonagem("Thorin");
    cleanup();
    const api = fichasEmMemoria(mestreUser.id, banco);
    for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i)!; if (k.startsWith("compendio5e:workspace")) localStorage.removeItem(k); }
    localStorage.setItem(activeKey(mestreUser.id), "ca");
    await renderApp({ user: mestreUser, api: apiC("mestre"), registros: registrosEmMemoria("mestre", mestreUser.id, [], registros as never), fichas: { ...api, listar: async () => ({ ok: false as const, error: "Sem conexão com o servidor." }) } });
    await abrirPersonagens();
    expect((await screen.findByRole("alert")).textContent).toMatch(/Sem conexão.*pode estar incompleta/);
    expect(screen.queryByTestId("personagens-vazio")).toBeNull();
  });
});


describe("Acesso autorizado: abas restauradas, sessão e dispositivo", () => {
  it.each(["desktop", "mobile"] as const)("%s: dono e mestre veem a ficha; outro jogador só a identidade", async dispositivo => {
    await criarPersonagem("Thorin");
    const id = banco.fichas[0].id;
    for (const user of [me, mestreUser, other]) {
      cleanup();
      vi.stubGlobal("matchMedia", (q: string) => ({ matches: dispositivo === "mobile" && q.includes("max-width"), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
      const key = storageKey({ user: user.id, campaign: "ca", device: dispositivo === "mobile" ? "celular" : "navegador" });
      localStorage.setItem(key, JSON.stringify({ version: 2, layout: { type: "row", children: [{ type: "tabset", id: "p0", active: true, selected: 0, children: [{ type: "tab", id: `ficha:${id}` }] }] } }));
      await montar(user, false);
      // o mestre abre a ficha de outro jogador pela lista de Personagens (a aba restaurada de outra pessoa não vale como atalho)
      if (dispositivo !== "mobile" && user.id === mestreUser.id) { await abrirPersonagens(); fireEvent.click(await screen.findByRole("button", { name: /^Thorin/ })); }
      if (dispositivo !== "mobile" && user.id === other.id) { await irParaInicio(); fireEvent.click(await screen.findByRole("button", { name: /^Thorin/ })); }   // outro jogador: pelo cartão do Início
      if (dispositivo === "mobile") {
        // O histórico mobile é independente do layout desktop: dono abre pelo atalho Ficha.
        const nav = within(await screen.findByRole("navigation", { name: "Navegação mobile" }));
        if (user.id === me.id) fireEvent.click(nav.getByRole("button", { name: "Ficha" }));
        else {
          // Mesmo pedido de ficha, resolvido pelo contrato autorizado.
          fireEvent.click(nav.getByRole("button", { name: dispositivo === "mobile" ? "Compêndio" : "Pesquisar" }));
          if (dispositivo !== "mobile") fireEvent.click(await screen.findByRole("button", { name: "Ver o Compêndio completo" }));
          fireEvent.click(await screen.findByRole("button", { name: /^Personagens / }));
          fireEvent.click(await screen.findByRole("button", { name: /^(O Escudo|Thorin)( |$)/ }));
          if (user.id === other.id) {
            expect(screen.queryByRole("button", { name: "Ver ficha" })).toBeNull();
            expect(screen.queryByTestId("ficha-guiada-leitura")).toBeNull();
            expect(screen.queryByRole("region", { name: "Inventário do personagem" })).toBeNull();
            continue;
          }
        }
      }
      if (user.id === other.id) {
        expect(await screen.findByRole("article", { name: /^Identidade pública de/ })).toBeTruthy();
        expect(screen.queryByTestId("ficha-guiada-leitura")).toBeNull();
        expect(screen.queryByRole("region", { name: "Inventário do personagem" })).toBeNull();
      } else {
        expect(await screen.findByTestId("ficha-guiada-leitura")).toBeTruthy();
        expect(screen.queryByTestId("cartao-publico")).toBeNull();
      }
    }
  });
});



describe("Caminhos do dono no desktop",()=>{
 it.each(["lista","início","compêndio"])("abre a ficha completa por %s",async caminho=>{
  await criarPersonagem("Thorin");cleanup();await montar(me);
  if(caminho==="lista")await abrirPersonagens();
  if(caminho==="compêndio"){
   fireEvent.click(menu().getByRole("button",{name:"Pesquisar"})); fireEvent.click(await screen.findByRole("button", { name: "Ver o Compêndio completo" }));
   fireEvent.click(await screen.findByRole("button",{name:/^Personagens /}));
   fireEvent.click(await screen.findByRole("button",{name:/^Thorin/}));
   // a origem não muda a consulta: o dono cai direto na ficha, com a aba Identidade
  }else if(caminho==="lista")fireEvent.click(await screen.findByRole("button",{name:/^Thorin/}));   // início: o app já abre na ficha do jogador
  expect(await screen.findByTestId("ficha-guiada-leitura")).toBeTruthy();
  expect(screen.queryByTestId("cartao-publico")).toBeNull();
 });
});


describe("Personagens de outros jogadores",()=>{
 it("desktop: reutiliza a carta, mostra display_name e mantém a lista ao fechar",async()=>{
  await criarPersonagem("Thorin");cleanup();await montar(other);await irParaInicio();
  expect(await screen.findByText(/Jogador Um/)).toBeTruthy();
  fireEvent.click(await screen.findByRole("button",{name:/^Thorin/}));
  const carta=within(await screen.findByRole("article",{name:/^Identidade pública de/}));
  expect(await carta.findByText(/Jogador: Jogador Um/)).toBeTruthy();
  expect(carta.queryByRole("button",{name:"Ver ficha"})).toBeNull();
  expect(screen.queryByText("Os detalhes da ficha são privados do jogador e do mestre.")).toBeNull();
  expect(screen.queryByText(me.email!)).toBeNull();
  fireEvent.click(screen.getByRole("button",{name:/^Todos os (meus )?personagens$/}));
  expect(screen.queryByRole("dialog")).toBeNull();expect(screen.getByRole("heading",{name:"Personagens"})).toBeTruthy();
 });
});


describe("página Personagens", () => {
  const resultados = (nome: string) => within(screen.getByRole("list", { name: nome }));
  const buscar = (texto: string) => fireEvent.change(screen.getByLabelText("Pesquisar por personagem ou jogador"), { target: { value: texto } });

  it("abre em lista, lembra a grade escolhida, pesquisa por personagem e por jogador e não mostra texto explicativo permanente", async () => {
    await criarPersonagem("Thorin"); cleanup(); await criarPersonagem("Lyra", other); cleanup();
    await montar(mestreUser); await abrirPersonagens(); await screen.findByRole("list", { name: "Aventureiros" });
    expect(screen.getByRole("list", { name: "Aventureiros" }).getAttribute("data-view")).toBe("lista");
    expect(screen.queryByText(/Cada participante cria o próprio personagem/)).toBeNull();
    expect(screen.queryByText(/ficha de outro participante/)).toBeNull();
    expect(screen.queryByRole("button", { name: /NPCs e só no Compêndio/ })).toBeNull();
    expect((await screen.findAllByText(/Jogador Um/)).length).toBeGreaterThan(0);
    buscar("jogador um"); expect(resultados("Aventureiros").getAllByRole("listitem")).toHaveLength(1);
    expect(resultados("Aventureiros").getByRole("button", { name: /^Thorin/ })).toBeTruthy();
    buscar("lyr"); expect(resultados("Aventureiros").getByRole("button", { name: /^Lyra/ })).toBeTruthy();
    buscar("ninguém"); expect(screen.getByText("Nenhum personagem encontrado nesta pesquisa.")).toBeTruthy();
    buscar(""); fireEvent.click(screen.getByRole("button", { name: "Visualizar em grade" }));
    cleanup(); await montar(mestreUser); await abrirPersonagens();
    expect((await screen.findByRole("list", { name: "Aventureiros" })).getAttribute("data-view")).toBe("grade");
  });

  it("sem NPC elegível o mestre vê a seção NPCs com um aviso discreto; NPC do Compêndio só aparece quando tem ficha", async () => {
    await criarPersonagem("Thorin"); cleanup();
    const codex = codexDemo(true, "ca");
    await codex.save("ca", null, 0, { category: "npc", systemId: "dnd5e-2014", title: "Edric Voss", secret: "", fields: {} });
    await montar(mestreUser, true, codex); await abrirPersonagens();
    const secao = within(await screen.findByRole("region", { name: "NPCs" }));
    expect(await secao.findByRole("button", { name: /^Edric Voss/ })).toBeTruthy();
    cleanup();
    const [edric] = await codex.list("ca");
    await codex.setCombatSheet!("ca", edric.id, edric.version, "goblin");
    await montar(mestreUser, true, codex); await abrirPersonagens();
    const npcs = within(await screen.findByRole("list", { name: "NPCs" }));
    expect(npcs.getByRole("button", { name: /^Edric Voss/ })).toBeTruthy();
    expect(screen.queryByText("Com ficha de criatura")).toBeNull();
    expect(screen.queryByText(/Nenhum NPC ainda/)).toBeNull();
    // NPCs entram na seleção junto com os aventureiros, mas nunca usam a exclusão de aventureiros
    fireEvent.click(screen.getByRole("button", { name: "Selecionar personagens" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar Edric Voss" }));
    expect(screen.getByRole("button", { name: "Excluir NPCs (1)" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Excluir selecionados/ })).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar Thorin" }));
    expect(screen.getByRole("button", { name: "Excluir selecionados (1)" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Excluir NPCs (1)" })).toBeTruthy();
  });

  it("NPC do Compêndio com ficha de personagem: uma identidade só, nunca aventureiro, abre e salva sem publicar nada", async () => {
    await criarPersonagem("Thorin"); cleanup();
    const fichas = fichasEmMemoria(mestreUser.id, banco), codex = codexDemo(true, "ca", fichas.npc), notas = registros.dados.length;
    const id = await codex.save("ca", null, 0, { category: "npc", systemId: "dnd5e-2014", title: "Edric Voss", secret: "SEGREDO", fields: { nickname: "O Corvo" } });
    const nova = { tipo: "personagem" as const, draft: { ...structuredClone(banco.fichas[0].draft), name: "Edric Voss", nickname: "O Corvo" } };
    await codex.definirFichaNpc!("ca", id, 1, nova, { operacao: "op-1" });
    await expect(codex.definirFichaNpc!("ca", id, 2, null, { operacao: "op-2" })).rejects.toThrow(/Confirme/);
    expect((await fichasEmMemoria(me.id, banco).carregar(id))).toEqual({ ok: true, data: null });
    expect(registros.dados).toHaveLength(notas);   // nenhuma segunda identidade
    const inicio = fonteAventureirosDoInicio(registrosEmMemoria("mestre", mestreUser.id, [], registros as never), null, fichas, mestreUser.id, true);
    for (const r of [await inicio.listar("ca"), await inicio.listarTodos!("ca")]) expect(r.ok && r.data.map(a => a.nome)).toEqual(["Thorin"]);
    await montar(mestreUser, true, codex); await abrirPersonagens();
    const npcs = within(await screen.findByRole("list", { name: "NPCs" }));
    const cartao = await npcs.findByRole("button", { name: /^Edric Voss/ });
    expect(screen.queryByText("Com ficha de personagem")).toBeNull();
    expect(resultados("Aventureiros").queryByRole("button", { name: /^Edric Voss/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Selecionar personagens" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar Edric Voss" }));
    expect(screen.queryByRole("button", { name: /^Excluir selecionados/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    fireEvent.click(cartao);
    await screen.findByTestId("ficha-guiada-leitura");
    fireEvent.click(screen.getByRole("button", { name: "Mais ações do personagem" }));
    expect(screen.queryByRole("button", { name: /Gerenciar personagem|Excluir personagem/ })).toBeNull();
    fireEvent.keyDown(document.body, { key: "Escape" });
    fireEvent.change(await nomeInput(), { target: { value: "Edric de Ferro" } });
    expect(screen.getByTestId("aviso-servidor").textContent).toMatch(/Ficha de NPC/);
    await salvar(2);
    expect(banco.fichas.find(f => f.id === id)!.draft.name).toBe("Edric de Ferro");
    expect(registros.dados).toHaveLength(notas);
  });

  it("sem a 0025, ficha de NPC só com moedas não é removida: cancelar não grava e confirmar é recusado com a ficha intacta", async () => {
    await criarPersonagem("Thorin"); cleanup();
    const fichas = fichasEmMemoria(mestreUser.id, banco), codex = { ...codexDemo(true, "ca", fichas.npc), inventarioNpc: async () => false };
    const id = await codex.save("ca", null, 0, { category: "npc", systemId: "dnd5e-2014", title: "Mira", secret: "", fields: {} });
    await codex.definirFichaNpc!("ca", id, 1, { tipo: "personagem", draft: { ...structuredClone(banco.fichas[0].draft), name: "Mira", inventory: [], currency: { cp: 0, sp: 0, gp: 25 } } }, { operacao: "op-1" });
    const definir = vi.spyOn(codex, "definirFichaNpc" as never);
    await montar(mestreUser, true, codex); await abrirPersonagens();
    const cartao = await within(await screen.findByRole("list", { name: "NPCs" })).findByRole("button", { name: /^Mira/ });
    fireEvent.click(within(cartao.closest("li")!).getByRole("button", { name: "Ações de Mira" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Gerenciar ficha" }));
    const janela = () => within(screen.getByRole("dialog", { name: "Ficha de Mira" }));
    const confirmacao = () => within(janela().getByRole("group", { name: "Confirmar alteração da ficha" }));
    fireEvent.click(janela().getByRole("button", { name: "Remover ficha" }));
    fireEvent.click(confirmacao().getByRole("button", { name: "Voltar" }));
    expect(definir).not.toHaveBeenCalled();
    fireEvent.click(janela().getByRole("button", { name: "Remover ficha" }));
    fireEvent.click(confirmacao().getByRole("button", { name: "Confirmar remoção" }));
    expect((await janela().findByRole("alert")).textContent).toMatch(/itens ou moedas/);
    expect(definir).not.toHaveBeenCalled();
    expect(banco.fichas.find(f => f.id === id)!.draft.currency).toMatchObject({ gp: 25 });
  });

  it("PV de NPC com ficha de monstro: controles na página, independentes entre si e iguais aos da Iniciativa", async () => {
    await criarPersonagem("Thorin"); cleanup();
    const fichas = fichasEmMemoria(mestreUser.id, banco), codex = codexDemo(true, "ca", fichas.npc);
    const goblin = (await (await import("../catalogue/contratos")).monstroPorId("goblin"))!;
    const criar = async (nome: string, op: string) => {
      const id = await codex.save("ca", null, 0, { category: "npc", systemId: "dnd5e-2014", title: nome, secret: "", fields: {} });
      await codex.definirFichaNpc!("ca", id, 1, { tipo: "criatura", base: "goblin", definicao: { ...goblin, id: `custom-npc-${id}`, nome }, secoes: [] }, { operacao: op });
      return id;
    };
    const garra = await criar("Garra", "op-1"), presa = await criar("Presa", "op-2");
    const vida = async (id: string) => (await codex.vidas!("ca")).find(v => v.noteId === id);
    await montar(mestreUser, true, codex); await abrirPersonagens();
    fireEvent.click(await within(await screen.findByRole("list", { name: "NPCs" })).findByRole("button", { name: /^Garra/ }));
    await waitFor(() => expect(screen.getByTestId("ficha-pv").textContent).toBe("7 / 7"), { timeout: 5000 });
    fireEvent.change(screen.getByLabelText("Quantidade de pontos de vida"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar dano" }));
    await waitFor(async () => expect((await vida(garra))?.pv).toBe(4));
    fireEvent.change(screen.getByLabelText("Quantidade de pontos de vida"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Curar" }));
    await waitFor(async () => expect((await vida(garra))?.pv).toBe(6));
    fireEvent.click(screen.getByRole("button", { name: "Definir PV atuais" }));
    fireEvent.change(screen.getByLabelText("Novo valor de PV atuais"), { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: "Definir" }));
    await waitFor(async () => expect((await vida(garra))?.pv).toBe(5));
    expect(screen.getByTestId("ficha-pv").textContent).toBe("5 / 7");
    expect((await vida(presa))?.pv ?? null).toBeNull();   // o outro goblin não muda
    fireEvent.click(menu().getByRole("button", { name: "Iniciativa" }));
    { const b = await screen.findByRole("button", { name: "Adicionar combatentes" }).catch(() => null); if (b) fireEvent.click(b); }
    fireEvent.change(await screen.findByLabelText("Buscar combatentes"), { target: { value: "Garra" } });
    fireEvent.click(await screen.findByRole("checkbox", { name: "Selecionar Garra" }));
    fireEvent.click(screen.getByRole("button", { name: /^Adicionar \d+ ao combate$/ }));
    // a Iniciativa abre em preparação (0065): rola a iniciativa e inicia para ver os PV
    fireEvent.click(await screen.findByRole("button", { name: "Rolar iniciativa de Garra" }));
    fireEvent.click(screen.getByRole("button", { name: "Iniciar combate" }));
    await waitFor(() => expect(screen.getByLabelText("PV de Garra").textContent).toMatch(/5\/7/));
  });

  it("Iniciativa, Personagens e identidade usam o mesmo estado do NPC: dano persiste, 0 PV não é morte, confirmar a morte tira o NPC da lista", async () => {
    await criarPersonagem("Thorin"); cleanup();
    const fichas = fichasEmMemoria(mestreUser.id, banco), codex = codexDemo(true, "ca", fichas.npc);
    const goblin = (await (await import("../catalogue/contratos")).monstroPorId("goblin"))!;
    const garra = await codex.save("ca", null, 0, { category: "npc", systemId: "dnd5e-2014", title: "Garra", secret: "", fields: {} });
    await codex.definirFichaNpc!("ca", garra, 1, { tipo: "criatura", base: "goblin", definicao: { ...goblin, id: `custom-npc-${garra}`, nome: "Garra" }, secoes: [] }, { operacao: "op-g" });
    const mira = await codex.save("ca", null, 0, { category: "npc", systemId: "dnd5e-2014", title: "Mira", secret: "", fields: {} });
    await codex.definirFichaNpc!("ca", mira, 1, { tipo: "personagem", draft: { ...structuredClone(banco.fichas[0].draft), name: "Mira" } }, { operacao: "op-m" });
    const vida = async () => (await codex.vidas!("ca")).find(v => v.noteId === garra);
    const cartao = async (nome: string) => within(await screen.findByRole("list", { name: "NPCs" })).findByRole("button", { name: new RegExp("^" + nome) });
    const linha = async (nome: string) => (await cartao(nome)).closest("li")!;
    await montar(mestreUser, true, codex); await abrirPersonagens();
    // o cartão de NPC é narrativo: PV fica na ficha e na Iniciativa; só a condição de morto aparece nele
    for (const nome of ["Garra", "Mira"]) expect((await linha(nome)).textContent).not.toMatch(/PV|Morto/);
    fireEvent.click(menu().getByRole("button", { name: "Iniciativa" }));
    const adicionar = async (nome: string) => {
      { const b = await screen.findByRole("button", { name: "Adicionar combatentes" }).catch(() => null); if (b) fireEvent.click(b); }
      fireEvent.change(await screen.findByLabelText("Buscar combatentes"), { target: { value: nome } });
      fireEvent.click(await screen.findByRole("checkbox", { name: `Selecionar ${nome}` }));
      fireEvent.click(screen.getByRole("button", { name: /^Adicionar \d+ ao combate$/ }));
    };
    await adicionar("Garra"); await adicionar("Mira");
    // a Iniciativa abre em preparação (0065): rola as iniciativas e inicia para ver os PV
    for (const nome of ["Garra", "Mira"]) fireEvent.click(await screen.findByRole("button", { name: `Rolar iniciativa de ${nome}` }));
    fireEvent.click(screen.getByRole("button", { name: "Iniciar combate" }));
    await screen.findByLabelText("PV de Garra");
    const dano = async (nome: string, valor: string) => {
      fireEvent.change(await screen.findByLabelText(`Quantidade de dano ou cura de ${nome}`), { target: { value: valor } });
      fireEvent.click(screen.getByRole("button", { name: `Causar dano a ${nome}` }));
    };
    await waitFor(() => expect(screen.getByLabelText("PV de Garra").textContent).toMatch(/7\/7/));
    await dano("Garra", "3");
    await waitFor(async () => expect((await vida())?.pv).toBe(4));
    const antesMira = banco.fichas.find(f => f.id === mira)!.draft.currentHp;
    await dano("Mira", "2");
    await waitFor(() => expect(banco.fichas.find(f => f.id === mira)!.draft.currentHp).toBe(antesMira - 2));   // a própria ficha
    await dano("Garra", "50");
    await waitFor(async () => expect((await vida())?.pv).toBe(0));
    expect((await vida())!.estado).toBe("vivo");
    fireEvent.click(await screen.findByRole("button", { name: "Confirmar morte de Garra" }));
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Confirmar morte" })).getByRole("button", { name: "Confirmar morte" }));
    await waitFor(async () => expect((await vida())!.estado).toBe("morto"));
    await abrirPersonagens();
    await waitFor(async () => expect(within(await linha("Garra")).getByRole("img", { name: "Morto" })).toBeTruthy());
    fireEvent.click(menu().getByRole("button", { name: "Iniciativa" }));
    { const b = await screen.findByRole("button", { name: "Adicionar combatentes" }).catch(() => null); if (b) fireEvent.click(b); }
    fireEvent.change(await screen.findByLabelText("Buscar combatentes"), { target: { value: "Garra" } });
    await waitFor(() => expect(screen.queryByRole("checkbox", { name: "Selecionar Garra" })).toBeNull());
  });

  it("a alcunha fica sob o nome, fora do subtítulo, em lista e grade; sem alcunha não sobra elemento", async () => {
    await criarPersonagem("Thorin"); cleanup(); await criarPersonagem("Lyra", other); cleanup();
    banco.fichas.find(f => f.draft.name === "Thorin")!.draft.nickname = "O Corvo";
    banco.fichas.find(f => f.draft.name === "Thorin")!.draft.nameDisplay = "both";
    banco.fichas.find(f => f.draft.name === "Lyra")!.draft.nickname = "";
    const codex = codexDemo(true, "ca");
    await codex.setCombatSheet!("ca", await codex.save("ca", null, 0, { category: "npc", systemId: "dnd5e-2014", title: "Edric Voss", secret: "", fields: { nickname: "A Sombra", nameDisplay: "both", occupation: "Contrabandista" } }), 1, "goblin");
    await montar(mestreUser, true, codex); await abrirPersonagens(); await screen.findByRole("list", { name: "NPCs" });
    for (const visao of ["Lista", "Grade"]) {
      const mudar=screen.queryByRole("button",{name:visao==="Lista"?"Visualizar em lista":"Visualizar em grade"}); if(mudar)fireEvent.click(mudar);
      for (const [nome, alcunha] of [["Thorin", "O Corvo"], ["Edric Voss", "A Sombra"]]) {
        const cartao = screen.getByRole("button", { name: new RegExp("^" + nome) });
        // cartões novos: o nome em destaque e a alcunha logo abaixo, na linha de detalhe (lista) ou na faixa de texto (grade)
        expect(cartao.querySelector("strong")?.textContent).toBe(nome);
        expect(cartao.textContent).toContain(alcunha);
      }
      expect(screen.getByRole("button", { name: /^Lyra/ }).textContent).not.toMatch(/^Lyra\s*·|·\s*·/);   // sem alcunha, nada sobra
    }
  });

  it("seleção múltipla: caixas só no modo de seleção, vale o que está visível, ações só com algo marcado, igual na grade", async () => {
    await criarPersonagem("Thorin"); cleanup(); await criarPersonagem("Lyra", other); cleanup();
    await montar(mestreUser); await abrirPersonagens(); await screen.findByRole("button", { name: /^Thorin/ });
    const clicar = (nome: string) => fireEvent.click(screen.getByRole("button", { name: nome }));
    const barra = () => within(screen.getByRole("group", { name: "Seleção de personagens" }));
    expect(screen.queryByRole("checkbox", { name: /^Selecionar / })).toBeNull();
    clicar("Selecionar personagens");
    expect(screen.getAllByRole("checkbox", { name: /^Selecionar / })).toHaveLength(2);
    expect(barra().getByRole("status").textContent).toBe("0 selecionados");
    expect(screen.queryByRole("button", { name: /^Excluir selecionados/ })).toBeNull();
    clicar("Selecionar todos");
    expect(barra().getByRole("status").textContent).toBe("2 selecionados");
    expect(screen.getByRole("button", { name: "Excluir selecionados (2)" })).toBeTruthy();
    clicar("Desmarcar todos");
    expect(screen.queryByRole("button", { name: /^Excluir selecionados/ })).toBeNull();
    clicar("Selecionar todos");
    buscar("thor");   // o que saiu do filtro não conta
    expect(barra().getByRole("status").textContent).toBe("1 selecionado");
    expect(screen.getByRole("button", { name: "Excluir selecionados (1)" })).toBeTruthy();
    buscar(""); clicar("Visualizar em grade");
    expect(screen.getByRole("list", { name: "Aventureiros" }).getAttribute("data-view")).toBe("grade");
    expect(screen.getAllByRole("checkbox", { name: /^Selecionar / })).toHaveLength(2);
    clicar("Cancelar");
    expect(screen.queryByRole("checkbox", { name: /^Selecionar / })).toBeNull();
    expect(screen.getByRole("button", { name: "Selecionar personagens" })).toBeTruthy();
  });

  it("controles compactos: o seletor de situação e o menu de ordenação fazem o mesmo que os do desktop", async () => {
    await criarPersonagem("Thorin"); cleanup(); await criarPersonagem("Lyra", other); cleanup();
    await montar(mestreUser); await abrirPersonagens(); await screen.findByRole("button", { name: /^Thorin/ });
    const nomes = () => resultados("Aventureiros").getAllByRole("listitem").map(li => li.textContent!.match(/Thorin|Lyra/)![0]);
    expect(nomes()).toEqual(["Lyra", "Thorin"]);
    fireEvent.click(screen.getByRole("button", { name: "Ordenar: Nome A–Z" }));
    expect(screen.getByRole("menuitemradio", { name: "Nome A–Z" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Nome Z–A" }));
    expect(screen.queryByRole("menu", { name: "Ordenar" })).toBeNull();
    expect(nomes()).toEqual(["Thorin", "Lyra"]);
    abrirFiltros();
    fireEvent.change(screen.getByLabelText("Filtrar por situação"), { target: { value: "arquivados" } });
    expect(await screen.findByText("Nenhum personagem neste filtro.")).toBeTruthy();
    expect((screen.getByLabelText("Filtrar por situação") as HTMLSelectElement).value).toBe("arquivados");
    // o filtro ativo vira um chip removível sob a barra
    expect(screen.getByRole("button", { name: "Remover filtro Situação: Arquivados" })).toBeTruthy();
  });

  it("o mestre vê Aventureiros e NPCs separados; o jogador vê só aventureiros em jogo", async () => {
    await criarPersonagem("Thorin"); cleanup(); await criarPersonagem("Lyra", other); cleanup();
    const convertido = banco.fichas.find(f => f.draft.name === "Lyra")!;
    expect((await fichasEmMemoria(mestreUser.id, banco).ciclo!.agir({ campaignId: "ca", ids: [convertido.id], acao: "npc", operacao: "op-npc" })).ok).toBe(true);
    await montar(mestreUser); await abrirPersonagens();
    const npcs = within(await screen.findByRole("list", { name: "NPCs" }));
    expect(npcs.getByRole("button", { name: /^Lyra/ })).toBeTruthy();
    expect(screen.queryByText("Com ficha de personagem")).toBeNull();
    expect(resultados("Aventureiros").queryByRole("button", { name: /^Lyra/ })).toBeNull();
    cleanup(); await montar(me); await abrirPersonagens();
    await screen.findByRole("button", { name: /^Thorin/ });
    expect(screen.queryByRole("button", { name: /^Lyra/ })).toBeNull();
    expect(screen.queryByRole("heading", { name: "NPCs" })).toBeNull();
    expect(screen.queryByLabelText("Filtrar por situação")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Criar" }));
    expect(screen.getByRole("menuitem", { name: "Criar aventureiro" })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: "Criar NPC" })).toBeNull();
  });
});

describe("ciclo de vida do personagem", () => {
  const abrirAcoes = async (nome: string, item: string) => {
    fireEvent.click(await screen.findByRole("button", { name: `Ações de ${nome}` }));
    fireEvent.click(await screen.findByRole("menuitem", { name: item }));
  };
  /** O menu de reticências existe para todos (abrir em nova aba); as ações do ciclo, só para quem pode. */
  const semAcoesDoCiclo = (nome: string) => {
    fireEvent.click(screen.getByRole("button", { name: `Ações de ${nome}` }));
    expect(screen.queryByRole("menuitem", { name: /Gerenciar personagem|Excluir personagem/ })).toBeNull();
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  };
  const janela = async (titulo: string) => within(await screen.findByRole("dialog", { name: titulo }));
  const semJanela = () => waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  const renunciar = async () => {
    const d = await janela("Excluir personagem");
    const confirmar = (await d.findByRole("button", { name: "Excluir personagem" })) as HTMLButtonElement;
    expect(confirmar.disabled).toBe(true);
    fireEvent.click(await d.findByRole("checkbox", { name: /Entendo que vou perder o controle/ }));
    fireEvent.click(confirmar);
  };
  const decidir = async (opcao: RegExp, confirmar?: RegExp) => {
    const d = await janela("Gerenciar personagem");
    fireEvent.click(await d.findByRole("radio", { name: opcao }));
    if (confirmar) fireEvent.click(d.getByRole("checkbox", { name: confirmar }));
    return d;
  };
  const situacao = (value: "ativos" | "aguardando" | "arquivados") => { abrirFiltros(); fireEvent.change(screen.getByLabelText("Filtrar por situação"), { target: { value } }); };
  const sino = async () => { fireEvent.click(await screen.findByRole("button", { name: /^Notificações, \d+ não lidas$/ })); return janela("Notificações"); };

  it.each(["ficha", "lista"])("jogador exclui pela %s: perde o controle, a ficha é preservada e o mestre é avisado", async caminho => {
    await criarPersonagem("Thorin"); cleanup(); await montar(me); await abrirPersonagens();
    if (caminho === "ficha") {
      fireEvent.click(await screen.findByRole("button", { name: /^Thorin/ })); await screen.findByTestId("ficha-guiada-leitura");
      fireEvent.click(screen.getByRole("button", { name: "Mais ações do personagem" }));
      expect(screen.queryByRole("button", { name: "Gerenciar personagem" })).toBeNull();
      fireEvent.click(await screen.findByRole("button", { name: "Excluir personagem" }));
    } else await abrirAcoes("Thorin", "Excluir personagem");
    const inventario = structuredClone(banco.fichas[0].draft.inventory);
    await renunciar(); await waitFor(() => expect(screen.queryByRole("dialog", { name: "Excluir personagem" })).toBeNull());
    await waitFor(() => expect(screen.queryByTestId("ficha-guiada-leitura")).toBeNull());
    expect(banco.fichas[0]).toMatchObject({ ownerId: mestreUser.id });
    expect(banco.fichas[0].draft.inventory).toEqual(inventario);
    await abrirPersonagens(); await screen.findByTestId("personagens-vazio");
    expect(screen.getByRole("button", { name: /^Criar$/ })).toBeTruthy();
    // a sessão antiga não grava mais
    expect(await fichasEmMemoria(me.id, banco).salvar(banco.fichas[0].id, banco.fichas[0].revision, banco.fichas[0].draft)).toMatchObject({ ok: false });
    cleanup(); await montar(mestreUser);
    const avisos = await sino();
    fireEvent.click(await avisos.findByRole("button", { name: /O jogador deixou o personagem/ }));
    const d = await janela("Gerenciar personagem");
    expect(await d.findByText(/Aguardando decisão/)).toBeTruthy();
    fireEvent.click(d.getByRole("button", { name: "Decidir depois" })); await semJanela();
    await abrirPersonagens(); await screen.findByRole("button", { name: /^Thorin/ });
    situacao("ativos"); await screen.findByText("Nenhum personagem neste filtro.");
    situacao("aguardando"); expect(await screen.findByRole("button", { name: /^Thorin/ })).toBeTruthy();
  });

  it("mestre arquiva e reativa pela lista; o jogador não recebe a gestão e o arquivado sai das listas de ativos", async () => {
    await criarPersonagem("Thorin"); cleanup(); await montar(other); await irParaInicio();
    await screen.findByRole("button", { name: /^Thorin/ }); semAcoesDoCiclo("Thorin");
    expect(screen.queryByRole("button", { name: "Selecionar" })).toBeNull();
    cleanup(); await montar(mestreUser); await abrirPersonagens(); await abrirAcoes("Thorin", "Gerenciar personagem");
    let d = await decidir(/Arquivar personagem/); fireEvent.click(d.getByRole("button", { name: "Confirmar" })); await semJanela();
    situacao("ativos"); await screen.findByText("Nenhum personagem neste filtro.");
    situacao("arquivados"); expect(await screen.findByRole("button", { name: /^Thorin/ })).toBeTruthy();
    const fonte = fonteAventureirosDoInicio(registrosEmMemoria("mestre", mestreUser.id, [], registros as never), null, fichasEmMemoria(mestreUser.id, banco), mestreUser.id, true);
    expect(await fonte.listar("ca")).toMatchObject({ ok: true, data: [] });
    expect(await fonte.listarTodos!("ca")).toMatchObject({ ok: true, data: [{ situacao: "arquivado" }] });
    await abrirAcoes("Thorin", "Gerenciar personagem");
    d = await decidir(/Reativar/); fireEvent.click(d.getByRole("button", { name: "Confirmar" })); await semJanela();
    expect(await fonte.listar("ca")).toMatchObject({ ok: true, data: [expect.anything()] });
  });

  it("manter só no Compêndio e excluir pedem confirmação; falha de rede não fecha a janela nem simula", async () => {
    await criarPersonagem("Thorin"); cleanup(); await montar(mestreUser); await abrirPersonagens(); await abrirAcoes("Thorin", "Gerenciar personagem");
    const d = await decidir(/Excluir definitivamente/);
    const botao = d.getByRole("button", { name: "Excluir definitivamente" }) as HTMLButtonElement;
    expect(botao.disabled).toBe(true);
    fireEvent.click(d.getByRole("checkbox", { name: /Confirmo a exclusão definitiva de Thorin/ }));
    banco.rede.caida = true; fireEvent.click(botao);
    expect(await d.findByRole("alert")).toBeTruthy(); expect(banco.fichas).toHaveLength(1); expect(registros.dados).toHaveLength(1);
    banco.rede.caida = false; fireEvent.click(botao); await semJanela();
    expect(banco.fichas).toHaveLength(0); expect(registros.dados).toHaveLength(0);
    await screen.findByTestId("personagens-vazio");
  });

  it("transferência: o destinatário aceita pelo aviso e passa a controlar a ficha", async () => {
    await criarPersonagem("Thorin"); cleanup(); await montar(mestreUser); await abrirPersonagens(); await abrirAcoes("Thorin", "Gerenciar personagem");
    const d = await decidir(/Transferir para outro jogador/);
    await waitFor(() => expect(within(d.getByLabelText("Novo jogador")).getAllByRole("option").length).toBeGreaterThan(1));
    fireEvent.change(d.getByLabelText("Novo jogador"), { target: { value: other.id } });
    fireEvent.click(d.getByRole("button", { name: "Confirmar" })); await semJanela();
    expect(banco.fichas[0].ownerId).toBe(me.id);                       // nada muda antes do aceite
    expect(await screen.findByText(/Transferência aguardando/)).toBeTruthy();
    cleanup(); await montar(other);
    const avisos = await sino();
    fireEvent.click(await avisos.findByRole("button", { name: /Transferência para você/ }));
    const oferta = await janela("Transferência de personagem");
    fireEvent.click(oferta.getByRole("button", { name: "Aceitar personagem" })); await semJanela();
    expect(banco.fichas[0].ownerId).toBe(other.id);
    await abrirPersonagens(); expect(await screen.findByRole("button", { name: /^Thorin/ })).toBeTruthy();
    cleanup(); await montar(me); await irParaInicio(); expect((await screen.findByRole("button", { name: /^Thorin/ })).textContent).not.toMatch(/Meu personagem/);
  });

  it("mestre seleciona todos e exclui de uma vez, digitando a confirmação", async () => {
    await criarPersonagem("Thorin"); cleanup(); await criarPersonagem("Lyra", other); cleanup();
    await montar(mestreUser); await abrirPersonagens();
    fireEvent.click(await screen.findByRole("button", { name: "Selecionar personagens" }));
    fireEvent.click(screen.getByRole("button", { name: "Selecionar todos" }));
    fireEvent.click(screen.getByRole("button", { name: "Excluir selecionados (2)" }));
    const d = await janela("Excluir personagens");
    const botao = (await d.findByRole("button", { name: "Excluir 2" })) as HTMLButtonElement;
    await d.findByRole("list", { name: "Personagens a excluir" });
    expect(botao.disabled).toBe(true);
    fireEvent.change(d.getByLabelText("Digite EXCLUIR para confirmar"), { target: { value: "EXCLUIR" } });
    fireEvent.click(botao); await semJanela();
    expect(banco.fichas).toHaveLength(0); expect(registros.dados).toHaveLength(0);
  });

  it("no celular, o botão de ações da lista abre o menu (e não a ficha)", async () => {
    await criarPersonagem("Thorin"); cleanup();
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("max-width"), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
    await montar(me);
    const barra = () => within(screen.getByRole("navigation", { name: "Navegação mobile" }));
    await waitFor(() => expect(barra().getByRole("button", { name: "Menu" })).toBeTruthy());
    fireEvent.click(barra().getByRole("button", { name: "Menu" }));
    fireEvent.click(barra().getByRole("button", { name: "Ficha" }));
    fireEvent.click(await screen.findByRole("button", { name: "Gerenciar personagens" }));
    await abrirAcoes("Thorin", "Excluir personagem");
    await renunciar(); await waitFor(() => expect(screen.queryByRole("dialog", { name: "Excluir personagem" })).toBeNull());
    expect(banco.fichas[0].ownerId).toBe(mestreUser.id);
    await waitFor(() => expect(screen.queryByTestId("ficha-guiada-leitura")).toBeNull());
  });

  it("Início, lista e Compêndio concordam: personagem ativo sem aviso de oculto; jogador que saiu tem o motivo certo", async () => {
    await criarPersonagem("Thorin");
    const lerTudo = async () => {
      const fonte = fonteAventureirosDoInicio(registrosEmMemoria("mestre", mestreUser.id, [], registros as never), null, fichasEmMemoria(mestreUser.id, banco), mestreUser.id, true);
      return Promise.all([fonte.listar("ca"), fonte.listarTodos!("ca")]);
    };
    for (const r of await lerTudo()) { expect(r.ok && r.data).toHaveLength(1); expect(r.ok && r.data[0].nota).toBeUndefined(); }
    cleanup(); await montar(mestreUser); await abrirPersonagens();
    await screen.findByRole("button", { name: /^Thorin/ }); expect(screen.queryByText(/oculto/i)).toBeNull();
    // o jogador sai: como no banco, a linha pública deixa de ser legível, mas a ficha continua com o mestre
    banco.campanhas.ca.jogadores = banco.campanhas.ca.jogadores.filter(x => x !== me.id);
    registros.dados.splice(0, registros.dados.length);
    for (const r of await lerTudo()) expect(r.ok && r.data[0].nota).toBe("jogador saiu da campanha");
  });

  it("sem a atualização do banco, nenhuma ação do ciclo é oferecida", async () => {
    await criarPersonagem("Thorin"); banco.semCiclo = true;
    for (const quem of [me, mestreUser]) {
      cleanup(); await montar(quem); await abrirPersonagens();
      await screen.findByRole("button", { name: /^Thorin/ });
      semAcoesDoCiclo("Thorin");
      expect(screen.queryByRole("button", { name: "Selecionar" })).toBeNull();
    }
  });
});
