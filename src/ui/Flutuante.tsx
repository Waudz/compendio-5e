// Janela flutuante pequena ancorada ao botão que a abre (PV temporários, condições, resultado de rolagem). Fecha ao clicar fora ou com Escape.
// Desenhada fora do cartão (portal, posição fixa) e reposicionada pelo espaço livre: nunca é cortada pela tela, pelo cartão ou pela rolagem.
import { useFecharComVoltar } from "./useFecharComVoltar";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useFecharMenu } from "../useFecharMenu";
import "./ui.css";

const MARGEM = 8;

/** Posiciona `caixa` junto à âncora, pelo espaço livre: `abaixo` abre embaixo (ou em cima) do botão; `lado` abre ao lado dele (direita, senão
 *  esquerda), com a altura limitada à tela, para janelas altas que não devem cobrir a linha de onde vieram. */
export function usePosicaoAncorada(aberto: boolean, ancora: () => HTMLElement | null | undefined, caixa: React.RefObject<HTMLElement | null>, alinhar: "direita" | "esquerda" = "direita", modo: "abaixo" | "lado" = "abaixo") {
  const [pos, setPos] = useState<{ top: number; left: number }>();
  useLayoutEffect(() => {
    if (!aberto) { setPos(undefined); return; }
    const posicionar = () => {
      const b = ancora()?.getBoundingClientRect(), c = caixa.current;
      if (!b || !c) return;
      const w = c.offsetWidth, h = c.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
      let left: number, top: number;
      if (modo === "lado" && vw >= 700) {
        left = b.right + 6 + w <= vw - MARGEM ? b.right + 6 : b.left - 6 - w >= MARGEM ? b.left - 6 - w : Math.max(MARGEM, vw - w - MARGEM);
        top = Math.max(MARGEM, Math.min(b.top - 12, vh - h - MARGEM));
      } else {
        let ancoraX = alinhar === "direita" ? b.right - w : b.left;
        if (ancoraX < MARGEM) ancoraX = b.left;   // não cabe à esquerda do botão: abre para a direita dele
        left = Math.max(MARGEM, Math.min(ancoraX, vw - w - MARGEM));
        const abaixo = b.bottom + 4;
        top = abaixo + h <= vh - MARGEM ? abaixo : Math.max(MARGEM, b.top - h - 4);
      }
      setPos(p => (p && Math.abs(p.top - top) < 0.5 && Math.abs(p.left - left) < 0.5 ? p : { top, left }));
    };
    posicionar();
    window.addEventListener("resize", posicionar); window.addEventListener("scroll", posicionar, true);
    const ro = typeof ResizeObserver === "function" && caixa.current ? new ResizeObserver(posicionar) : undefined;
    if (ro && caixa.current) ro.observe(caixa.current);
    return () => { window.removeEventListener("resize", posicionar); window.removeEventListener("scroll", posicionar, true); ro?.disconnect(); };
  }, [aberto, alinhar, modo]);   // eslint-disable-line react-hooks/exhaustive-deps
  return { position: "fixed" as const, top: pos?.top ?? 0, left: pos?.left ?? 0, visibility: pos ? "visible" as const : "hidden" as const };
}

/** Janela flutuante aberta por fora (o elemento clicado é a âncora): mesmo fechamento e posicionamento de `Flutuante`. */
export function JanelaAncorada({ ancora, rotulo, onFechar, children, modo = "lado" }: { ancora: HTMLElement; rotulo: string; onFechar: () => void; children: ReactNode; modo?: "abaixo" | "lado" }) {
  const caixa = useRef<HTMLDivElement>(null), alvo = useRef<HTMLElement | null>(ancora);
  alvo.current = ancora;
  useFecharMenu(true, caixa, alvo, onFechar);
  useFecharComVoltar(true, onFechar);
  const estilo = usePosicaoAncorada(true, () => alvo.current, caixa, "esquerda", modo);
  return createPortal(<div ref={caixa} className="flutuante-janela" role="dialog" aria-label={rotulo} style={estilo}>{children}</div>, document.body);
}

export function Flutuante({ gatilho, rotulo, children, alinhar = "direita", modo = "abaixo" }: {
  /** Recebe o estado e devolve o botão (com `ref` e `onClick` fornecidos). */
  gatilho: (p: { aberto: boolean; alternar: () => void; ref: React.RefObject<HTMLButtonElement> }) => ReactNode;
  rotulo: string; children: (fechar: () => void) => ReactNode; alinhar?: "direita" | "esquerda"; modo?: "abaixo" | "lado";
}) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null), botao = useRef<HTMLButtonElement>(null) as React.RefObject<HTMLButtonElement>;
  useFecharMenu(aberto, caixa, botao, () => setAberto(false));
  useFecharComVoltar(aberto, () => setAberto(false));
  const estilo = usePosicaoAncorada(aberto, () => botao.current, caixa, alinhar, modo);
  return <span className="flutuante">{gatilho({ aberto, alternar: () => setAberto(a => !a), ref: botao })}
    {aberto && createPortal(<div ref={caixa} className="flutuante-janela" role="dialog" aria-label={rotulo} style={estilo}>{children(() => setAberto(false))}</div>, document.body)}</span>;
}
