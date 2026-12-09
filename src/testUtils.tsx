import { CodexProvider, type CodexApi } from "./compendio/conhecimento";
import { AventureirosContext } from "./AventureirosContext";
import type { FonteAventureiros } from "./inicio";
// Apoio aos testes (não é importado pelo app).
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { act } from "react";
import App from "./App";
import { AuthGate } from "./AuthGate";
import { AuthProvider } from "./AuthContext";
import { CampaignsProvider } from "./CampaignsContext";
import type { CampaignApi } from "./campaigns";
import type { CapaApi } from "./capa";
import type { ConfigCampanhaApi } from "./configCampanha";
import type { FichasApi } from "./fichas";
import type { RegistrosApi } from "./registros";
import { RegistrosProvider } from "./RegistrosContext";
import { minimalLayout, storageKey, VERSION } from "./persistence";
import { defaultLayout } from "./workspace";

/** localStorage em memória, com length/key como o real (necessário para a limpeza por prefixo). */
export function memoryStorage() {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, v); },
    removeItem: (k: string) => { m.delete(k); },
    clear: () => m.clear(),
  };
}

export const me = { id: "u1", email: "eu@exemplo.com" } as User;
export const other = { id: "u2", email: "outra@exemplo.com" } as User;
type Listener = (event: string, session: { user: User } | null) => void;

/** Cliente de autenticação falso: sessão inicial opcional e `emit` para simular eventos do Supabase. */
export function fakeAuth(user: User | null) {
  const listeners: Listener[] = [];
  const client = { auth: {
    getSession: async () => ({ data: { session: user ? { user } : null }, error: null }),
    onAuthStateChange: (l: Listener) => { listeners.push(l); return { data: { subscription: { unsubscribe() {} } } }; },
  } } as unknown as SupabaseClient;
  return { client, emit: (event: string, session: { user: User } | null) => act(() => { listeners.forEach(l => l(event, session)); }) };
}

export const emptyCampaignApi = () => ({ list: async () => ({ ok: true, data: [] }) }) as unknown as CampaignApi;

/** Monta o aplicativo completo (porta de entrada + espaço de trabalho). Com usuário, espera o menu aparecer. */
export async function renderApp(opts: { aventureiros?: FonteAventureiros; codex?: CodexApi; user?: User | null; api?: CampaignApi; auth?: ReturnType<typeof fakeAuth>; registros?: RegistrosApi; capa?: CapaApi; fichas?: FichasApi; config?: ConfigCampanhaApi; waitForMenu?: boolean } = {}) {
  const auth = opts.auth ?? fakeAuth(opts.user === undefined ? me : opts.user);
  const api = opts.api ?? emptyCampaignApi();
  const app = <AuthProvider client={auth.client}><CampaignsProvider apiFactory={() => api}><AuthGate>{opts.registros || opts.capa || opts.fichas || opts.config ? <RegistrosProvider api={opts.registros ?? null} capa={opts.capa ?? null} fichas={opts.fichas} config={opts.config ?? null}><App/></RegistrosProvider> : <App/>}</AuthGate></CampaignsProvider></AuthProvider>;
  const comFonte = opts.aventureiros ? <AventureirosContext.Provider value={opts.aventureiros}>{app}</AventureirosContext.Provider> : app;
  const view = render(opts.codex ? <CodexProvider api={opts.codex}>{comFonte}</CodexProvider> : comFonte);
  if (opts.user !== null && opts.waitForMenu !== false) await screen.findByRole("navigation", { name: "Menu principal" });
  return { ...view, auth, api };
}

/** Abre a lista de personagens pelo menu: "Personagens" (mestre) ou "Ficha" → "Gerenciar personagens" (jogador). */
export async function abrirListaDePersonagens() {
  const menu = () => within(screen.getByRole("navigation", { name: "Menu principal" }));
  const item = await waitFor(() => menu().queryByRole("button", { name: "Ficha" }) ?? menu().getByRole("button", { name: "Personagens" }));
  const doJogador = item.textContent === "Ficha";
  fireEvent.click(item);
  // com um personagem aberto no painel, a lista volta pela lateral
  const completa = screen.queryByRole("button", { name: /^Todos os (meus )?personagens$|^Todas as organizações$|^Todos os documentos$/ });
  if (completa && completa.getAttribute("aria-current") !== "true") fireEvent.click(completa);
  if (doJogador && !screen.queryByRole("dialog", { name: "Gerenciar personagens" })) fireEvent.click(await screen.findByRole("button", { name: "Gerenciar personagens" }));
}

/** Espaço de trabalho salvo com a aba "Personagens" aberta (ex.: layout antigo do jogador, que não a tem mais no menu). */
export function semearAbaDePersonagens(userId: string, campaignId = "ca") {
  localStorage.setItem(storageKey({ user: userId, campaign: campaignId, device: "navegador" }), JSON.stringify({ version: VERSION, layout: minimalLayout(defaultLayout()) }));
}
