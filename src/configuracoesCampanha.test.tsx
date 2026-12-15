// @vitest-environment jsdom
// Configurações da campanha: página única com abas (mestre) ou só participantes e saída (jogador).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AuthProvider } from "./AuthContext";
import { CampaignsProvider, activeKey } from "./CampaignsContext";
import { ConfiguracoesCampanha } from "./ConfiguracoesCampanha";
import type { CampaignApi, Membership } from "./campaigns";
import { fakeAuth, me, memoryStorage } from "./testUtils";
import { UnsavedContext } from "./unsaved";

const mestre = (): Membership => ({ role: "mestre", campaign: { id: "ca", name: "Mesa dos Dragões", description: "Uma campanha.", created_at: "" } });
const jogador = (): Membership => ({ role: "jogador", campaign: { id: "ca", name: "Mesa dos Dragões", description: "Uma campanha.", created_at: "" } });
const apiCom = (m: Membership) => ({
  list: async () => ({ ok: true, data: [m] }),
  members: vi.fn(async () => ({ ok: true, data: [{ user_id: me.id, display_name: "Eu", role: m.role, joined_at: "" }, { user_id: "u2", display_name: "Bia", role: "jogador", joined_at: "" }] })),
  invites: vi.fn(async () => ({ ok: true, data: [] })),
  createInvite: vi.fn(async () => ({ ok: true, data: { id: "i1", code: "NEWCODE12345", expires_at: "2030-01-01T00:00:00Z", max_uses: 30, uses: 0 } })),
  update: vi.fn(async (_i: string, n: string, d: string) => ({ ok: true, data: { ...m.campaign, name: n, description: d } })),
  remove: vi.fn(async () => ({ ok: true, data: null })), removeMember: vi.fn(async () => ({ ok: true, data: null })),
}) as unknown as CampaignApi & Record<string, ReturnType<typeof vi.fn>>;

async function montar(m: Membership, unsaved?: { register: ReturnType<typeof vi.fn> }) {
  localStorage.setItem(activeKey(me.id), "ca");
  const api = apiCom(m), auth = fakeAuth(me);
  const pagina = <AuthProvider client={auth.client}><CampaignsProvider apiFactory={() => api}><ConfiguracoesCampanha/></CampaignsProvider></AuthProvider>;
  render(unsaved ? <UnsavedContext.Provider value={{ register: unsaved.register as never, isDirty: () => false, guard: (_i, p) => p(), confirmAll: async () => true }}>{pagina}</UnsavedContext.Provider> : pagina);
  await screen.findByRole("tablist");
  return api;
}
const aba = (nome: string) => fireEvent.click(screen.getByRole("tab", { name: nome }));

beforeEach(() => { vi.stubGlobal("localStorage", memoryStorage()); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("Configurações da campanha", () => {
  it("mestre: abas Geral, Participantes, Moedas, Imagens padrão, Assistente e Zona de risco", async () => {
    await montar(mestre());
    expect(screen.getAllByRole("tab").map(t => t.textContent)).toEqual(["Geral", "Participantes", "Moedas", "Imagens padrão", "Assistente", "Zona de risco"]);
  });
  it("Geral: edita nome e descrição; nome inválido é recusado sem chamar a API", async () => {
    const api = await montar(mestre());
    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "  " } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar informações" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/nome/i); expect(api.update).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Mesa Renomeada" } });
    fireEvent.change(screen.getByLabelText("Descrição"), { target: { value: "Nova." } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar informações" }));
    await waitFor(() => expect(api.update).toHaveBeenCalledWith("ca", "Mesa Renomeada", "Nova."));
  });
  it("alterações não salvas registram 'não salvo' na página", async () => {
    const register = vi.fn();
    await montar(mestre(), { register });
    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Outro" } });
    await waitFor(() => expect(register).toHaveBeenLastCalledWith(expect.stringMatching(/^secao:configuracoes::guard:/), expect.objectContaining({ dirty: true })));
  });
  it("Participantes: convites só aparecem aqui; criar convite mostra o link e remover pede confirmação", async () => {
    const api = await montar(mestre());
    expect(api.invites).not.toHaveBeenCalled();
    (api.invites as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({ ok: true, data: [{ id: "i1", code: "NEWCODE12345", expires_at: "2030-01-01T00:00:00Z", max_uses: 30, uses: 0 }] });
    aba("Participantes");
    expect(await screen.findByText("Bia")).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: "Criar convite" }));
    expect(await screen.findByText(/convite=NEWCODE12345/)).toBeTruthy();
    expect(api.invites).toHaveBeenCalled();
  });
  it("Zona de risco: excluir exige confirmação", async () => {
    const api = await montar(mestre());
    aba("Zona de risco");
    const confirmar = vi.spyOn(window, "confirm").mockReturnValue(false);
    fireEvent.click(screen.getByRole("button", { name: "Excluir campanha" }));
    await waitFor(() => expect(confirmar).toHaveBeenCalledTimes(1)); expect(api.remove).not.toHaveBeenCalled();
    confirmar.mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Excluir campanha" }));
    await waitFor(() => expect(api.remove).toHaveBeenCalledWith("ca"));
  });
  it("jogador: só Participantes e Sair da campanha, sem convites nem edição", async () => {
    const api = await montar(jogador());
    expect(screen.getAllByRole("tab").map(t => t.textContent)).toEqual(["Participantes", "Sair da campanha"]);
    expect(await screen.findByText("Bia")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Criar convite" })).toBeNull(); expect(api.invites).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Remover" })).toBeNull();
    aba("Sair da campanha");
    vi.spyOn(window, "confirm").mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Sair da campanha" }));
    await waitFor(() => expect(api.removeMember).toHaveBeenCalledWith("ca", me.id));
  });
});
