// @vitest-environment jsdom
// Encontros (entrega 2): lista + página na mesma aba, descrição, edição individual de criaturas, compatibilidade dos dados salvos.
import { criarEncontro } from "../tests/combate-ui";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { adicionarParticipante, chaveCombate, chaveEncontros, definirDescricao, duplicarEncontro, editarParticipante, lerEncontros, type Encontro } from "./combate";

vi.mock("./AuthContext", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("./CampaignsContext", () => ({ useCampaigns: () => ({ active: { role: "mestre", campaign: { id: "c1", name: "Véu Negro" } } }) }));
import { EncontrosPanel } from "./Iniciativa";

const base: Encontro = { id: "e1", nome: "Covil", participantes: [{ id: "p1", nome: "Goblin", quantidade: 2, pv: 7 }] };
beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("domínio dos encontros", () => {
  it("edita só a cópia: valida valores, remove PV/CA com null e mantém a origem", () => {
    const com = { ...base, participantes: [{ id: "p1", nome: "Ogro", quantidade: 1, pv: 59, ca: 11, ref: { tipo: "monstro" as const, id: "ogre" } }] };
    const r = editarParticipante(com, "p1", { nome: " Ogro ferido ", pv: 30, ca: null, notas: " carrega um saco " });
    expect(r.participantes[0]).toEqual({ id: "p1", nome: "Ogro ferido", quantidade: 1, pv: 30, notas: "carrega um saco", ref: { tipo: "monstro", id: "ogre" } });
    expect(editarParticipante(com, "p1", { quantidade: 0 })).toBe(com);
    expect(editarParticipante(com, "p1", { quantidade: 51 })).toBe(com);
    expect(editarParticipante(com, "p1", { nome: "  " })).toBe(com);
    expect(editarParticipante(com, "p1", { ca: 99 })).toBe(com);
    expect(editarParticipante(com, "nao-existe", { nome: "X" })).toBe(com);
  });
  it("descrição: define, limpa e é copiada na duplicação; dados antigos sem descrição seguem válidos", () => {
    const d = definirDescricao(base, "  Sala escura  "); expect(d.descricao).toBe("Sala escura");
    expect("descricao" in definirDescricao(d, "  ")).toBe(false);
    expect(duplicarEncontro(d).descricao).toBe("Sala escura");
    expect(lerEncontros(JSON.stringify([base]))).toEqual([base]);   // formato antigo intacto
    const novo = adicionarParticipante(d, { nome: "Lobo", quantidade: 1, pv: 11, ca: 13, notas: "faminto" });
    expect(lerEncontros(JSON.stringify([novo]))).toEqual([novo]);   // campos novos sobrevivem à leitura
  });
});

describe("tela Encontros: lista e página", () => {
  it("lista mostra resumo; Abrir leva à página na mesma tela; Voltar retorna", async () => {
    localStorage.setItem(chaveEncontros("u1", "c1"), JSON.stringify([{ ...base, descricao: "Sala dos goblins" }]));
    render(<EncontrosPanel/>);
    const cartao = await screen.findByRole("region", { name: "Encontro Covil" });
    expect(within(cartao).getByText(/2× Goblin/)).toBeTruthy();
    fireEvent.click(within(cartao).getByRole("button", { name: "Abrir encontro Covil" }));
    const pagina = await screen.findByRole("region", { name: "Página do encontro Covil" });
    expect(screen.queryByRole("region", { name: "Encontro Covil" })).toBeNull();
    expect((within(pagina).getByLabelText("Descrição") as HTMLTextAreaElement).value).toBe("Sala dos goblins");
    fireEvent.click(within(pagina).getByRole("button", { name: /Voltar à lista/ }));
    expect(await screen.findByRole("region", { name: "Encontro Covil" })).toBeTruthy();
  });
  it("descrição, edição individual, quantidade compacta e remoção persistem", async () => {
    localStorage.setItem(chaveEncontros("u1", "c1"), JSON.stringify([base]));
    render(<EncontrosPanel/>);
    fireEvent.click(await screen.findByRole("button", { name: "Abrir encontro Covil" }));
    const pagina = await screen.findByRole("region", { name: "Página do encontro Covil" });
    const guardado = () => JSON.parse(localStorage.getItem(chaveEncontros("u1", "c1"))!)[0] as Encontro;
    const desc = within(pagina).getByLabelText("Descrição"); fireEvent.change(desc, { target: { value: "Emboscada ao entardecer" } }); fireEvent.blur(desc);
    await waitFor(() => expect(guardado().descricao).toBe("Emboscada ao entardecer"));
    await waitFor(() => expect(guardado().participantes).toHaveLength(2));   // o grupo antigo vira criaturas individuais
    fireEvent.click(within(pagina).getByRole("button", { name: "Grupo Goblin ×2" }));
    const acao = (nome: string, item: string) => { fireEvent.click(within(pagina).getByRole("button", { name: `Ações de ${nome}` })); fireEvent.click(screen.getByRole("menuitem", { name: item })); };
    acao("Goblin 1", "Editar criatura");
    const form = screen.getByRole("dialog", { name: "Editar criatura Goblin 1" });
    fireEvent.change(within(form).getByLabelText("Nome"), { target: { value: "Goblin chefe" } }); fireEvent.change(within(form).getByLabelText("PV"), { target: { value: "15" } });
    fireEvent.change(within(form).getByLabelText("CA"), { target: { value: "17" } }); fireEvent.change(within(form).getByLabelText("Notas"), { target: { value: "usa escudo" } });
    fireEvent.click(within(form).getByRole("button", { name: "Salvar criatura" }));
    await waitFor(() => expect(guardado().participantes[0]).toMatchObject({ nome: "Goblin chefe", pv: 15, ca: 17, notas: "usa escudo", quantidade: 1 }));
    expect(within(pagina).getByLabelText("PV 15")).toBeTruthy(); expect(within(pagina).getByLabelText("CA 17")).toBeTruthy();
    acao("Goblin chefe", "Editar criatura");
    fireEvent.change(within(screen.getByRole("dialog", { name: "Editar criatura Goblin chefe" })).getByLabelText("PV"), { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar criatura" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/Confira os valores/); expect(guardado().participantes[0].pv).toBe(15);
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    vi.spyOn(window, "confirm").mockReturnValue(true);
    acao("Goblin chefe", "Remover criatura");
    await waitFor(() => expect(guardado().participantes.map(p => p.nome)).toEqual(["Goblin 2"]));
  });
  it("monstro do Bestiário entra como cópia com PV, CA e referência; editar não toca o catálogo", async () => {
    render(<EncontrosPanel/>); await screen.findByText("Nenhum encontro preparado");
    criarEncontro("Toca");
    const pagina = await screen.findByRole("region", { name: "Página do encontro Toca" });   // criar já abre a página
    fireEvent.click(within(pagina).getByRole("button", { name: "Adicionar criatura" })); const dlg = screen.getByRole("dialog", { name: "Adicionar criatura" }); fireEvent.change(await within(dlg).findByLabelText("Buscar monstro"), { target: { value: "ogro" } });
    fireEvent.click(await within(screen.getByRole("dialog", { name: "Adicionar criatura" })).findByRole("button", { name: /Adicionar Ogro do Bestiário/ }));
    const guardado = () => JSON.parse(localStorage.getItem(chaveEncontros("u1", "c1"))!)[0] as Encontro;
    await waitFor(() => expect(guardado().participantes[0]).toMatchObject({ ref: { tipo: "monstro", id: "ogre" }, pv: 59, ca: 11 }));
    fireEvent.click(within(pagina).getByRole("button", { name: "Ações de Ogro" })); fireEvent.click(screen.getByRole("menuitem", { name: "Editar criatura" }));
    fireEvent.change(within(screen.getByRole("dialog", { name: "Editar criatura Ogro" })).getByLabelText("PV"), { target: { value: "40" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar criatura" }));
    await waitFor(() => expect(guardado().participantes[0]).toMatchObject({ pv: 40, ref: { id: "ogre" } }));
  });
  it("usa o modificador do Bestiário uma vez na rolagem antes de enviar", async () => {
    const enc: Encontro = { id: "e1", nome: "Covil", participantes: [
      { id: "p1", nome: "Goblin", quantidade: 1, pv: 7, ref: { tipo: "monstro", id: "goblin" } },
    ] };
    localStorage.setItem(chaveEncontros("u1", "c1"), JSON.stringify([enc]));
    render(<EncontrosPanel/>);
    fireEvent.click(await screen.findByRole("button", { name: "Abrir encontro Covil" }));
    fireEvent.click(screen.getByRole("button", { name: "Iniciar encontro" }));
    fireEvent.click(screen.getByRole("button", { name: "Iniciar com combate" }));
    const envio = within(screen.getByRole("dialog", { name: "Enviar à Iniciativa" }));
    await waitFor(() => expect((envio.getByLabelText("Modificador de Goblin") as HTMLInputElement).value).toBe("2"));
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    fireEvent.click(envio.getByRole("button", { name: "Rolar iniciativa de Goblin" }));
    expect((envio.getByLabelText("Iniciativa de Goblin") as HTMLInputElement).value).toBe("13");
    fireEvent.click(envio.getByRole("button", { name: "Enviar 1 ao combate" }));
    await waitFor(() => expect(JSON.parse(localStorage.getItem(chaveCombate("u1", "c1"))!).combatentes[0].iniciativa).toBe(13));
  });
  it("na página, envia só parte das criaturas para a Iniciativa e o encontro fica intacto", async () => {
    const enc: Encontro = { id: "e1", nome: "Covil", participantes: [{ id: "p1", nome: "Goblin 1", quantidade: 1, pv: 7 }, { id: "p2", nome: "Goblin 2", quantidade: 1, pv: 7 }, { id: "p3", nome: "Lobo", quantidade: 1, pv: 11 }] };
    localStorage.setItem(chaveEncontros("u1", "c1"), JSON.stringify([enc]));
    render(<EncontrosPanel/>);
    fireEvent.click(await screen.findByRole("button", { name: "Abrir encontro Covil" }));
    const pagina = await screen.findByRole("region", { name: "Página do encontro Covil" });
    fireEvent.click(within(pagina).getByRole("button", { name: "Grupo Goblin ×2" })); fireEvent.click(within(pagina).getByRole("button", { name: "Selecionar criaturas" })); fireEvent.click(within(pagina).getByLabelText("Selecionar grupo Goblin"));
    fireEvent.click(within(pagina).getByRole("button", { name: "Enviar à Iniciativa" }));
    const dialogo = screen.getByRole("dialog", { name: "Enviar à Iniciativa" });
    fireEvent.change(within(dialogo).getByLabelText("Iniciativa de Goblin 1"), { target: { value: "14" } });
    fireEvent.click(within(dialogo).getByRole("button", { name: /Enviar 2 ao combate/ }));
    await waitFor(() => expect(JSON.parse(localStorage.getItem(chaveCombate("u1", "c1"))!).combatentes.map((c: { nome: string }) => c.nome).sort()).toEqual(["Goblin 1", "Goblin 2"]));
    expect(JSON.parse(localStorage.getItem(chaveCombate("u1", "c1"))!).combatentes.find((c: { nome: string }) => c.nome === "Goblin 1").iniciativa).toBe(14);
    expect(JSON.parse(localStorage.getItem(chaveEncontros("u1", "c1"))!)[0].participantes).toEqual(enc.participantes);
    expect(JSON.parse(localStorage.getItem(chaveEncontros("u1", "c1"))!)[0]).toMatchObject({ participantes: enc.participantes });   // configuração original intacta
  });
});
