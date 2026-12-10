import {useEffect, useRef, useState} from "react";
import {Castle, Info, LogOut, Settings, Shield, Eye, UserRound, Users, BookMarked, X} from "lucide-react";
import {useAuth} from "./AuthContext";
import { useCampaigns} from "./CampaignsContext";
import {useModoJogador} from "./modoJogador";
import {useUnsaved} from "./unsaved";
import {APP_PHASE, APP_VERSION} from "./version";
import type {TabSpec} from "./workspace";

/** Mesmas permissões em ambos os tamanhos. No computador o menu lateral já leva às páginas, então elas não se repetem aqui. */
export function GlobalMenu({onNavigate, onClose, comMenuLateral, pagina}: {onNavigate: (s: TabSpec) => void; onClose: () => void; comMenuLateral?: boolean; /** Celular: o Menu é uma página, não uma janela. */ pagina?: boolean}) {
  const {active, memberships, setActive} = useCampaigns(), {api} = useAuth(), unsaved = useUnsaved();
  const previa = useModoJogador();
  const master = active?.role === "mestre";
  const dialog = useRef<HTMLDivElement>(null), close = useRef(onClose); close.current = onClose;
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (pagina) return;
    const previous = document.activeElement as HTMLElement | null;
    const buttons = () => [...(dialog.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? [])];
    buttons()[0]?.focus();
    const key = (event: KeyboardEvent) => {
      // A confirmação de alterações não salvas fica acima do menu. Seu foco
      // e Escape pertencem a ela até a pessoa decidir se deseja sair.
      if (document.querySelector('[role="alertdialog"][aria-modal="true"]')) return;
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close.current(); }
      if (event.key !== "Tab") return;
      const items = buttons(), first = items[0], last = items[items.length - 1];
      if (!dialog.current?.contains(document.activeElement) || document.activeElement === (event.shiftKey ? first : last)) {
        event.preventDefault(); (event.shiftKey ? last : first)?.focus();
      }
    };
    document.addEventListener("keydown", key, true);
    return () => {document.removeEventListener("keydown", key, true); if (previous?.isConnected) previous.focus({preventScroll:true});};
  }, []);
  const go = (s: TabSpec) => {onClose(); onNavigate(s);};
  const conteudo = <>
      {pagina && memberships.length > 0 && <label className="menu-campanha">Campanha ativa
        <select value={active?.campaign.id ?? ""} onChange={async e => { const id = e.target.value; if (await unsaved.confirmAll()) setActive(id); }}>
          {memberships.map(m => <option key={m.campaign.id} value={m.campaign.id}>{m.campaign.name}</option>)}
        </select></label>}
      {previa.permitida && <section className="global-menu-group" aria-label="Visualização"><button onClick={async () => { if (await unsaved.confirmAll()) { previa.alternar(); onClose(); } }}><Eye size={18}/>{previa.ativa ? "Voltar à visão de mestre" : "Ver como jogador"}</button></section>}
      <section className="global-menu-group" aria-label="Campanha"><h2>Campanha</h2>
        <button onClick={() => go({kind:"secao", ref:"campanhas"})}><Castle size={18}/>{master ? "Gerenciar campanhas" : "Minhas campanhas"}</button>
        {active && !comMenuLateral && <><button onClick={() => go({kind:"secao", ref:"personagens"})}><Users size={18}/>Personagens</button>
          <button onClick={() => go({kind:"secao", ref:"diario"})}><BookMarked size={18}/>Diário</button>
          {master && <button onClick={() => go({kind:"secao", ref:"encontros"})}><Shield size={18}/>Encontros</button>}</>}
      </section>
      <section className="global-menu-group" aria-label="Conta e preferências"><h2>Conta e preferências</h2>
        <button onClick={() => go({kind:"conta", ref:"perfil"})}><UserRound size={18}/>Minha conta</button>
        <button onClick={() => go({kind:"conta", ref:"configuracoes"})}><Settings size={18}/>{pagina ? "Configurações" : "Aparência"}</button>
        <button onClick={() => go({kind:"conta", ref:"sobre"})}><Info size={18}/>Sobre o Compêndio</button>
      </section>
      <footer className="global-menu-group"><button disabled={busy || !api} onClick={async () => {
        if (!(await unsaved.confirmAll()) || !api) return;
        setBusy(true); setError(null); const r = await api.signOut(); setBusy(false);
        if (!r.ok) setError(r.error);
      }}><LogOut size={18}/>{busy ? "Saindo…" : "Sair"}</button>
        {error && <p role="alert">{error}</p>}<small>Compêndio {APP_VERSION} · {APP_PHASE}</small>
      </footer>
  </>;
  if (pagina) return <div className="content menu-pagina" role="region" aria-label="Menu de navegação">{conteudo}</div>;
  return <div className={"global-menu-overlay mobile-menu-overlay" + (comMenuLateral !== undefined ? " menu-ancorado" : "")} onClick={onClose}>
    <div className="global-menu-sheet mobile-menu-sheet" role="dialog" aria-modal="true" aria-label="Menu de navegação" ref={dialog} onClick={e => e.stopPropagation()}>
      <div className="mobile-menu-heading"><strong>{comMenuLateral !== undefined ? "Configurações" : "Menu"}</strong><button aria-label="Fechar menu" onClick={onClose}><X size={20}/></button></div>
      {conteudo}
    </div>
  </div>;
}
