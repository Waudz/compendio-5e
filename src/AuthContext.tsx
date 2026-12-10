import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createAuthApi, traduzirErro, type AuthApi } from "./auth";
import { clearLegacyLocalData, clearUserLocalData } from "./localData";
import { sessaoGuardada } from "./sessao";
import { supabase } from "./supabase";

/** unconfigured: sem Supabase (o app não abre); loading: lendo a sessão salva; reconnecting: há sessão salva que ainda não deu para renovar; signedOut: sem sessão (tela de login); authenticated: logado. */
export type AuthStatus = "unconfigured" | "loading" | "reconnecting" | "signedOut" | "authenticated";
export type AuthValue = { /** Tenta de novo recuperar a sessão salva. */ retry?: () => void; status: AuthStatus; user: User | null; recovery: boolean; endRecovery: () => void; loadError: string | null; api: AuthApi | null; client: SupabaseClient | null };

const Ctx = createContext<AuthValue>({ status: "unconfigured", user: null, recovery: false, endRecovery() {}, loadError: null, api: null, client: null });
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ client = supabase, children }: { client?: SupabaseClient | null; children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>(client ? "loading" : "unconfigured");
  const [user, setUser] = useState<User | null>(null);
  const [recovery, setRecovery] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const lastUserId = useRef<string | null>(null);
  const retomar = useRef<() => void>(() => {});

  useEffect(() => { clearLegacyLocalData(); }, []);   // restos de versões antigas (layout v1 e chaves sem dono)

  useEffect(() => {
    if (!client) return;
    let alive = true;
    let authEventReceived = false;
    const apply = (u: User | null) => {
      // Sem sessão agora, mas ela continua salva (rede fora, servidor ocupado): não é logout. Nada local é apagado.
      if (!u && sessaoGuardada()) { setStatus("reconnecting"); return; }
      // Saída (ou troca direta de conta): tudo que era local da conta anterior é apagado do aparelho.
      if (lastUserId.current && lastUserId.current !== (u?.id ?? null)) clearUserLocalData(lastUserId.current);
      lastUserId.current = u?.id ?? null;
      setUser(u); setStatus(u ? "authenticated" : "signedOut");
    };
    client.auth.getSession().then(({ data, error }) => {
      if (!alive || authEventReceived) return;
      if (error) setLoadError(traduzirErro(error));
      apply(data?.session?.user ?? null);
    }).catch(e => { if (alive && !authEventReceived) { setLoadError(traduzirErro(e)); apply(null); } });
    const { data } = client.auth.onAuthStateChange((event, session) => {
      if (!alive) return;
      authEventReceived = true;
      setLoadError(null);
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      if (event === "SIGNED_OUT") setRecovery(false);
      apply(session?.user ?? null);
    });
    retomar.current = () => {
      void client.auth.getSession().then(({ data }) => {
        if (!alive) return;
        if (data?.session?.user) apply(data.session.user); else if (!sessaoGuardada()) apply(null);
      }).catch(() => { /* continua reconectando */ });
    };
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, [client]);

  // enquanto reconecta: ao voltar a rede, ao reabrir o aplicativo e de tempos em tempos
  useEffect(() => {
    if (status !== "reconnecting") return;
    const tentar = () => retomar.current(), visivel = () => { if (!document.hidden) tentar(); };
    window.addEventListener("online", tentar); document.addEventListener("visibilitychange", visivel);
    const t = window.setInterval(tentar, 10_000);
    return () => { window.removeEventListener("online", tentar); document.removeEventListener("visibilitychange", visivel); window.clearInterval(t); };
  }, [status]);
  const retry = useCallback(() => retomar.current(), []);
  const api = useMemo(() => client ? createAuthApi(client) : null, [client]);
  const endRecovery = useCallback(() => setRecovery(false), []);
  const value = useMemo(() => ({ retry, status, user, recovery, endRecovery, loadError, api, client: client ?? null }), [retry, status, user, recovery, endRecovery, loadError, api, client]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
