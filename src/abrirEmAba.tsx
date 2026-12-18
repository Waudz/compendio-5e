// Menu de contexto "Abrir em nova aba" único para todo o aplicativo (reutiliza o ContextMenu e o openContentLink do workspace).
import { createContext, useContext, type MouseEvent as ReactMouseEvent } from "react";
import type {MenuItem} from "./ContextMenu";
import type { TabSpec } from "./workspace";
import { AbrirCartaContext, ehConsulta } from "./compendio/ConsultaCarta";

export type AbrirEmAba = { /** No outro grupo (criado se preciso); no celular, na própria aba, com retorno. */ aoLado?: (s: TabSpec, origem?: string) => void; navegar?: (s: TabSpec, origem?: string) => void; abrir: (s: TabSpec, origem?: string) => void; mostrar: (x: number, y: number, s: TabSpec, origem?: string,extras?:MenuItem[], consultar?: () => void) => void };
export const AbrirEmAbaContext = createContext<AbrirEmAba | null>(null);
/** Id da aba (painel) que está desenhando o conteúdo: a nova aba abre no mesmo grupo dela. */
export const OrigemAbaContext = createContext<string | undefined>(undefined);

/** Campos de texto e o editor rico mantêm o menu nativo do navegador (copiar, colar, corretor). */
export const ehAreaDeEdicao = (alvo: EventTarget | null) => alvo instanceof Element && !!alvo.closest("input, textarea, select, [contenteditable], .page-editor, .bn-container");

export function useAbrirEmAba() {
  const c = useContext(AbrirEmAbaContext), origem = useContext(OrigemAbaContext);
  // "Abrir" no menu de contexto usa a mesma consulta em janela do clique, quando a aba tem uma.
  const carta = useContext(AbrirCartaContext);
  const mostrar = (x: number, y: number, s: TabSpec, extras?: MenuItem[]) => {
    if (carta && ehConsulta(s)) c?.mostrar(x, y, s, origem, extras, () => carta(s));
    else if (extras?.length) c?.mostrar(x, y, s, origem, extras); else c?.mostrar(x, y, s, origem);
  };
  return {
    disponivel: !!c,
    aoClicar: (e: ReactMouseEvent, s: TabSpec) => { if(!c||!(e.ctrlKey||e.metaKey||e.button===1))return false; e.preventDefault();e.stopPropagation();c.abrir(s,origem);return true; },
    aoBotaoDoMeio: (e: ReactMouseEvent, s: TabSpec) => { if(c&&e.button===1){e.preventDefault();c.abrir(s,origem);} },
    abrir: (s: TabSpec) => c?.abrir(s, origem),
    navegar: (s: TabSpec) => (c?.navegar??c?.abrir)?.(s,origem),
    aoLado: (s: TabSpec) => (c?.aoLado??c?.navegar??c?.abrir)?.(s,origem),
    /** onContextMenu do item: abre o menu "Abrir em nova aba" (exceto sobre campos de texto/editor). */
    aoClicarDireito: (e: ReactMouseEvent, s: TabSpec,extras?:MenuItem[]) => { if (!c || ehAreaDeEdicao(e.target)) return; e.preventDefault(); mostrar(e.clientX, e.clientY, s, extras); },
    /** Registro relacionado: "Abrir" segue o mesmo caminho do clique (a própria aba), sem janela de consulta. */
    aoClicarDireitoRelacionado: (e: ReactMouseEvent, s: TabSpec, ir: (s: TabSpec) => void) => { if (!c || ehAreaDeEdicao(e.target)) return; e.preventDefault(); c.mostrar(e.clientX, e.clientY, s, origem, undefined, () => ir(s)); },
    /** Menu "Abrir…" num ponto da tela (ex.: botão direito num link dentro do editor, onde o clique direito comum é ignorado). */
    menuNoPonto: (x: number, y: number, s: TabSpec) => mostrar(x, y, s),
    /** Alternativa sem botão direito (celular/teclado): abre o mesmo menu junto de um botão. */
    abrirMenuEm: (el: Element, s: TabSpec,extras?:MenuItem[]) => { const r = el.getBoundingClientRect(); mostrar(r.left, r.bottom, s, extras); },
  };
}
