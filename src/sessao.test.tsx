// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { AuthProvider } from "./AuthContext";
import { AuthGate } from "./AuthGate";
import { createAuthApi } from "./auth";
import { fetchDeSessao, sessaoGuardada } from "./sessao";

const CHAVE = "sb-exemplo-auth-token";
const eu = { id: "11111111-1111-4111-8111-111111111111", email: "ana@exemplo.com" } as User;
afterEach(() => { cleanup(); localStorage.clear(); });

function cliente() {
  let ouvinte: (e: string, s: { user: User } | null) => void = () => {};
  let sessao: { user: User } | null = null;
  const auth = {
    getSession: vi.fn(async () => ({ data: { session: sessao }, error: null })),
    onAuthStateChange: vi.fn((f: typeof ouvinte) => { ouvinte = f; return { data: { subscription: { unsubscribe() {} } } }; }),
    signOut: vi.fn(async () => { localStorage.removeItem(CHAVE); ouvinte("SIGNED_OUT", null); return { error: null }; }),
  };
  return { client: { auth } as unknown as SupabaseClient, auth, voltarARede: () => { sessao = { user: eu }; }, emitir: (e: string, s: { user: User } | null) => act(() => ouvinte(e, s)) };
}
const montar = (c: SupabaseClient) => render(<AuthProvider client={c}><AuthGate><div data-testid="app">APP</div></AuthGate></AuthProvider>);

describe("sessão salva", () => {
  it("sair vale só para o aparelho atual", async () => {
    const f = cliente();
    await createAuthApi(f.client).signOut();
    expect(f.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("abrir sem rede com sessão guardada mostra reconexão, não o login, e volta sozinho", async () => {
    localStorage.setItem(CHAVE, JSON.stringify({ refresh_token: "r" }));
    const f = cliente(); montar(f.client);
    await screen.findByText(/Sua sessão continua salva/);
    await f.emitir("INITIAL_SESSION", null);
    expect(screen.queryByRole("heading", { name: "Entrar" })).toBeNull();
    f.voltarARede();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByTestId("app")).toBeTruthy();
    expect(localStorage.getItem(CHAVE)).not.toBeNull();
  });

  it("quem desiste de esperar pode entrar com outra conta", async () => {
    localStorage.setItem(CHAVE, JSON.stringify({ refresh_token: "r" }));
    const f = cliente(); montar(f.client);
    fireEvent.click(await screen.findByRole("button", { name: "Entrar com outra conta" }));
    expect(await screen.findByRole("heading", { name: "Entrar" })).toBeTruthy();
  });

  it("sem nada guardado vai para o login", async () => {
    expect(sessaoGuardada()).toBe(false);
    montar(cliente().client);
    expect(await screen.findByRole("heading", { name: "Entrar" })).toBeTruthy();
  });

  it("excesso de pedidos ou erro do servidor ao renovar contam como falha passageira; recusa continua recusa", async () => {
    const com = (status: number, url: string) => fetchDeSessao(async () => new Response(null, { status }))(url).then(r => r.status);
    const renovar = "https://x.supabase.co/auth/v1/token?grant_type=refresh_token";
    expect(await com(429, renovar)).toBe(503);
    expect(await com(500, renovar)).toBe(503);
    expect(await com(400, renovar)).toBe(400);
    expect(await com(429, "https://x.supabase.co/auth/v1/token?grant_type=password")).toBe(429);
  });
});

describe("com a biblioteca do Supabase de verdade", () => {
  const vencida = () => JSON.stringify({ access_token: "a.b.c", refresh_token: "antigo", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) - 3600, user: eu });
  const resposta = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });
  const real = (rede: () => Response) => createClient("https://exemplo.supabase.co", "sb_publishable_teste", {
    auth: { persistSession: true, autoRefreshToken: false }, global: { fetch: fetchDeSessao(async url => String(url).includes("/auth/v1/") ? rede() : resposta({ message: "sem dados neste teste" }, 404)) } });

  it.each([["sem rede", () => { throw new TypeError("Failed to fetch"); }], ["429", () => resposta({ code: "over_request_rate_limit" }, 429)]])
  ("acesso vencido e renovação %s: sessão preservada, sem tela de login; quando volta, renova", async (_nome, falha) => {
    localStorage.setItem(CHAVE, vencida());
    let ok = false, adiante = 0;
    // o relógio anda a cada falha: a biblioteca desiste das repetições na hora, sem o teste esperar meio minuto
    const agora = Date.now.bind(Date), relogio = vi.spyOn(Date, "now").mockImplementation(() => agora() + adiante);
    const client = real(() => ok ? resposta({ access_token: "d.e.f", refresh_token: "novo", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: eu }) : (adiante += 31_000, (falha as () => Response)()));
    montar(client);
    expect(await screen.findByText(/Sua sessão continua salva/, {}, { timeout: 45000 })).toBeTruthy();
    expect(localStorage.getItem(CHAVE)).toContain("antigo");
    ok = true; adiante += 120_000;
    // a biblioteca segura novas tentativas por alguns segundos depois de uma falha
    await vi.waitFor(async () => { const botao = screen.queryByRole("button", { name: "Tentar novamente" }); if (botao) fireEvent.click(botao); expect((await client.auth.getSession()).data.session?.refresh_token).toBe("novo"); }, { timeout: 90000, interval: 2000 });
    expect(await screen.findByTestId("app")).toBeTruthy();
    relogio.mockRestore();
  }, 150000);

  it("renovação recusada de verdade (token revogado) leva ao login", async () => {
    localStorage.setItem(CHAVE, vencida());
    montar(real(() => resposta({ code: "refresh_token_not_found", msg: "Invalid Refresh Token" }, 400)));
    expect(await screen.findByRole("heading", { name: "Entrar" }, { timeout: 20000 })).toBeTruthy();
    expect(localStorage.getItem(CHAVE)).toBeNull();
  }, 40000);
});
