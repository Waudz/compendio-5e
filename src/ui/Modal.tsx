// Janela modal compartilhada (confirmações, detalhes, formulários curtos): foco preso, Escape cancela e o foco volta a quem abriu.
import { X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useFecharComVoltar } from "./useFecharComVoltar";
import "./ui.css";

export function Modal({ titulo, onFechar, children, acoes, ocupado = false, largura: pedida = 440, sistema, cabecalho, alturaFixa = false, rotulo, pagina = false, semVoltar=false }: {
  pagina?: boolean; semVoltar?:boolean;
  /** Nome acessível da janela quando o título visível é genérico (ex.: "Ficha de recipiente"). */ rotulo?: string;
  /** Mesma altura em todas as abas: o rodapé e os botões não mudam de lugar ao trocar de aba. */ alturaFixa?: boolean;
  /** Cabeçalho de identidade (imagem, nome e ações) no lugar do título simples; o título continua nomeando a janela. */ cabecalho?: ReactNode;
  titulo: string; onFechar: () => void; children: ReactNode; acoes?: ReactNode; ocupado?: boolean; largura?: number;
  /** Classe do sistema de jogo (ex.: `sistema-dnd`), para a janela manter a identidade de quem a abriu. */ sistema?: string;
}) {
  const id = useId(), caixa = useRef<HTMLDivElement>(null);
  useFecharComVoltar(!pagina, onFechar, ocupado);
  // aberta por dentro de um <dialog> nativo, a janela precisa ficar nele: fora, ficaria atrás da camada superior do navegador
  const [alvo] = useState<Element>(() => document.activeElement?.closest("dialog[open]") ?? [...document.querySelectorAll("dialog[open]")].pop() ?? document.body);
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    // O diálogo é anunciado sem abrir o teclado virtual. Tab alcança os controles.
    caixa.current?.focus({ preventScroll: true });
    return () => { if (antes?.isConnected && !antes.matches("input, textarea, select, [contenteditable=true]")) antes.focus({ preventScroll: true }); };
  }, []);
  const tecla = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (!ocupado) onFechar(); return; }
    if (e.key !== "Tab" || !caixa.current) return;
    const focaveis = [...caixa.current.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea, a[href], summary")];
    const primeiro = focaveis[0], ultimo = focaveis[focaveis.length - 1];
    if (document.activeElement === caixa.current) { e.preventDefault(); (e.shiftKey ? ultimo : primeiro)?.focus(); }
    else if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo?.focus(); }
    else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro?.focus(); }
  };
  // Só existem três tamanhos de janela: compacta, padrão e larga.
  const largura = pedida <= 480 ? 440 : pedida <= 720 ? 720 : 960;
  if(pagina)return <section className={semVoltar?"consulta-pagina":"content consulta-pagina"} aria-label={rotulo??titulo}><header className="row">{cabecalho??<h1>{titulo}</h1>}{!semVoltar&&<button type="button" className="btn-secondary" onClick={onFechar}>Voltar</button>}</header>{children}{acoes&&<footer>{acoes}</footer>}</section>;
  return createPortal(<div className={"modal-fundo" + (sistema ? ` ${sistema}` : "")} onKeyDown={tecla} onPointerDown={e => { if (e.target === e.currentTarget && !ocupado) onFechar(); }}>
    <div ref={caixa} className={"modal-caixa" + (largura >= 600 ? " modal-extensa" : "") + (alturaFixa ? " modal-altura-fixa" : "")} role="dialog" aria-modal="true" aria-labelledby={rotulo ? undefined : id} aria-label={rotulo} tabIndex={-1} style={{ maxWidth: largura }}>
      <div className={"modal-topo" + (cabecalho ? " com-cabecalho" : "")}><h2 id={id} className={cabecalho ? "sr-only" : undefined}>{titulo}</h2>{cabecalho}<button type="button" className="modal-fechar" aria-label="Fechar" onClick={onFechar} disabled={ocupado}><X size={16} aria-hidden="true"/></button></div>
      <div className="modal-corpo">{children}</div>
      {acoes && <div className="modal-acoes">{acoes}</div>}
    </div>
  </div>, alvo);
}
