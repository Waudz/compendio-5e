import type { ReactNode } from "react";
import { AuthForms, NewPasswordForm } from "./AccountPanel";
import { useAuth } from "./AuthContext";
import { NomeDaConta } from "./NomeDaConta";
import logo from "../compendio-logo.svg";

const Screen = ({ children }: { children: ReactNode }) => <div className="gate">
  <div className="gate-card">
    <div className="gate-brand"><img src={logo} width={28} height={28} alt=""/><strong>Compêndio</strong></div>
    {children}
  </div></div>;

/** Porta de entrada: o aplicativo só é montado com sessão válida. Não existe acesso anônimo. */
export function AuthGate({ children }: { children: ReactNode }) {
  const { status, recovery, retry, client } = useAuth();
  const hasInvite = new URLSearchParams(window.location.search).has("convite");
  if (status === "unconfigured") return <Screen><div className="auth"><h1>Ambiente não configurado</h1>
    <div className="notice err" role="alert">O login não está configurado neste ambiente (faltam <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code>). O aplicativo exige conta e não abre sem ele.</div></div></Screen>;
  if (status === "loading") return <p role="status" className="sr-only">Carregando sessão…</p>;   // sem tela: só o fundo do app até a sessão chegar
  if (status === "reconnecting") return <Screen><div className="auth" role="status">
    <h1>Reconectando…</h1><p>Não foi possível falar com o servidor agora. Sua sessão continua salva neste aparelho.</p>
    <button type="button" className="btn-primary" onClick={retry}>Tentar novamente</button>
    <button type="button" className="btn-link" onClick={() => void client?.auth.signOut({ scope: "local" })}>Entrar com outra conta</button></div></Screen>;
  if (status === "signedOut") return <Screen>
    {hasInvite && <div className="notice ok" role="status">Você recebeu um convite de campanha. Entre ou crie sua conta; o convite será mantido e aceito após o acesso. Criar uma conta não concede acesso a outras campanhas privadas.</div>}
    <AuthForms/></Screen>;
  if (recovery) return <Screen><div className="auth"><h1>Definir nova senha</h1><NewPasswordForm primary/></div></Screen>;
  return <>{children}<NomeDaConta/></>;
}
