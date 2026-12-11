// Lista flutuante compartilhada (reticências, Criar, Ordenar, contexto): fica na viewport, muda de lado e de direção quando falta espaço
// e foge de contêineres com overflow, rolagem ou transformação ao ser renderizada num portal.
import { useEffect, useRef, type MutableRefObject, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

/** Ponto de ancoragem: o retângulo do gatilho ou uma posição (ex.: clique direito). */
export type Ancora = { gatilho: RefObject<HTMLElement | null> } | { x: number; y: number };

const MARGEM = 8;

/** Calcula e aplica a posição fixa de `el`. Alinha à borda direita do gatilho e, se não couber, à esquerda ou dentro da tela;
 *  abre para baixo e, se não couber, para cima. */
export function posicionarMenu(el: HTMLElement, ancora: Ancora) {
  if (window.matchMedia?.("(max-width:700px)").matches) return;
  const g = "gatilho" in ancora ? ancora.gatilho.current?.getBoundingClientRect() : undefined;
  if (("gatilho" in ancora) && !g) return;
  const caixa = el.getBoundingClientRect();
  const larg = window.innerWidth, alt = window.innerHeight;
  el.style.position = "fixed"; el.style.right = "auto"; el.style.bottom = "auto"; el.style.maxHeight = `${alt - MARGEM * 2}px`; el.style.overflowY = "auto";
  let esquerda: number, topo: number;
  if (g) {
    esquerda = g.right - caixa.width;                       // alinhado à direita do gatilho
    if (esquerda < MARGEM) esquerda = g.left;               // não coube: alinha à esquerda dele
    topo = g.bottom + 4;
    if (topo + caixa.height > alt - MARGEM && g.top - caixa.height - 4 >= MARGEM) topo = g.top - caixa.height - 4; // abre para cima
  } else {
    const p = ancora as { x: number; y: number };
    esquerda = p.x; topo = p.y;
    if (topo + caixa.height > alt - MARGEM) topo = p.y - caixa.height;
  }
  esquerda = Math.max(MARGEM, Math.min(esquerda, larg - caixa.width - MARGEM));
  topo = Math.max(MARGEM, Math.min(topo, alt - caixa.height - MARGEM));
  el.style.left = `${esquerda}px`; el.style.top = `${topo}px`;
  // dentro de uma janela deslocada, "fixo" conta a partir dela: compensa a diferença
  const real = el.getBoundingClientRect();
  if (real.width) { el.style.left = `${esquerda * 2 - real.left}px`; el.style.top = `${topo * 2 - real.top}px`; }
}

export function MenuFlutuante({ aberto, ancora, rotulo, children, referencia, aoMontar }: {
  aberto: boolean; ancora: Ancora; rotulo: string; children: ReactNode;
  /** Ref do elemento da lista (para o fechamento por clique fora). */ referencia?: MutableRefObject<HTMLDivElement | null>;
  aoMontar?: (el: HTMLDivElement) => void;
}) {
  const interno = useRef<HTMLDivElement | null>(null);
  const reposicionar = () => { if (interno.current) posicionarMenu(interno.current, ancora); };
  useEffect(() => {
    if (!aberto) return;
    window.addEventListener("scroll", reposicionar, true); window.addEventListener("resize", reposicionar);
    return () => { window.removeEventListener("scroll", reposicionar, true); window.removeEventListener("resize", reposicionar); };
  }, [aberto]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!aberto) return null;
  const base = "gatilho" in ancora ? ancora.gatilho.current : null;
  return createPortal(<div ref={el => {
    interno.current = el; if (referencia) referencia.current = el;
    if (!el) return;
    posicionarMenu(el, ancora); aoMontar?.(el);
  }} className="menu-acoes-lista" role="menu" aria-label={rotulo}>{children}</div>, base?.closest('dialog, [role="dialog"], .app, .mobile') ?? document.body);
}
