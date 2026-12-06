// Janela flutuante pequena ancorada ao botão que a abre (PV temporários, condições, resultado de rolagem). Fecha ao clicar fora ou com Escape.
// Desenhada fora do cartão (portal, posição fixa) e reposicionada pelo espaço livre: nunca é cortada pela tela, pelo cartão ou pela rolagem.
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useFecharMenu } from "../useFecharMenu";
import "./ui.css";

const MARGEM = 8;

export function Flutuante({ gatilho, rotulo, children, alinhar = "direita" }: {
  /** Recebe o estado e devolve o botão (com `ref` e `onClick` fornecidos). */
  gatilho: (p: { aberto: boolean; alternar: () => void; ref: React.RefObject<HTMLButtonElement> }) => ReactNode;
  rotulo: string; children: (fechar: () => void) => ReactNode; alinhar?: "direita" | "esquerda";
}) {
  const [aberto, setAberto] = useState(false), [pos, setPos] = useState<{ top: number; left: number }>();
  const caixa = useRef<HTMLDivElement>(null), botao = useRef<HTMLButtonElement>(null) as React.RefObject<HTMLButtonElement>;
  useFecharMenu(aberto, caixa, botao, () => setAberto(false));
  // mede o botão e a janela; abre para o lado e para cima ou para baixo conforme o espaço; acompanha rolagem e redimensionamento
  useLayoutEffect(() => {
    if (!aberto) { setPos(undefined); return; }
    const posicionar = () => {
      const b = botao.current?.getBoundingClientRect(), c = caixa.current;
      if (!b || !c) return;
      const w = c.offsetWidth, h = c.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
      let ancora = alinhar === "direita" ? b.right - w : b.left;
      if (ancora < MARGEM) ancora = b.left;   // não cabe à esquerda do botão: abre para a direita dele
      const left = Math.max(MARGEM, Math.min(ancora, vw - w - MARGEM));
      const abaixo = b.bottom + 4, top = abaixo + h <= vh - MARGEM ? abaixo : Math.max(MARGEM, b.top - h - 4);
      setPos(p => (p && Math.abs(p.top - top) < 0.5 && Math.abs(p.left - left) < 0.5 ? p : { top, left }));
    };
    posicionar();
    window.addEventListener("resize", posicionar); window.addEventListener("scroll", posicionar, true);
    const ro = typeof ResizeObserver === "function" && caixa.current ? new ResizeObserver(posicionar) : undefined;
    if (ro && caixa.current) ro.observe(caixa.current);
    return () => { window.removeEventListener("resize", posicionar); window.removeEventListener("scroll", posicionar, true); ro?.disconnect(); };
  }, [aberto, alinhar]);
  return <span className="flutuante">{gatilho({ aberto, alternar: () => setAberto(a => !a), ref: botao })}
    {aberto && createPortal(<div ref={caixa} className="flutuante-janela" role="dialog" aria-label={rotulo}
      style={{ position: "fixed", top: pos?.top ?? 0, left: pos?.left ?? 0, visibility: pos ? "visible" : "hidden" }}>{children(() => setAberto(false))}</div>, document.body)}</span>;
}
