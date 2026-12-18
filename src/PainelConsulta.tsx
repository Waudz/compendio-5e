// Painel lateral de consulta (computador): uma coluna única à direita da área principal, como no Compêndio 1.0.
// Tem histórico próprio (Voltar/Avançar), pode ser redimensionado, fechado (X) e "expandido" (a consulta passa para a área
// principal). Links clicados dentro do painel continuam nele; a página principal nunca é trocada por uma consulta.
// No celular não há painel: a consulta abre como página, com Voltar.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { BarraDaConsulta, type NaCarta } from "./compendio/ConsultaCarta";
import type { TabSpec } from "./workspace";
import { tabId } from "./workspace";
import { registrarVoltar } from "./voltarInterno";
import { RetornoDoPainelContext } from "./retornoDoPainel";
import "./painelConsulta.css";

export const LARGURA_MINIMA = 320, LARGURA_PADRAO = 460;
const CHAVE_LARGURA = "compendio_painel_consulta_largura";
/** A área principal nunca fica mais estreita que isto por causa do painel. */
const PRINCIPAL_MINIMA = 420;

/** `aberturas` conta os pedidos: abrir de novo a mesma página remonta-a (por exemplo, para mostrar outra aba da ficha). */
export type HistoricoDoPainel = { pilha: TabSpec[]; pos: number; aberturas?: number };
export const PAINEL_VAZIO: HistoricoDoPainel = { pilha: [], pos: 0 };

/** Abre no painel: a mesma página já no topo não é repetida; o que estava "à frente" do ponto atual é descartado. */
export function abrirNoHistorico(h: HistoricoDoPainel, s: TabSpec): HistoricoDoPainel {
  const atual = h.pilha[h.pos], aberturas = (h.aberturas ?? 0) + 1;
  if (atual && tabId(atual) === tabId(s)) return { pilha: [...h.pilha.slice(0, h.pos), s, ...h.pilha.slice(h.pos + 1)], pos: h.pos, aberturas };
  const pilha = [...h.pilha.slice(0, h.pos + 1), s].slice(-40);
  return { pilha, pos: pilha.length - 1, aberturas };
}

/** Limita a largura ao espaço disponível: o painel nunca espreme a área principal abaixo do mínimo. */
export function limitarLargura(largura: number, janela: number): number {
  const maxima = Math.max(LARGURA_MINIMA, janela - PRINCIPAL_MINIMA);
  return Math.round(Math.min(Math.max(largura, LARGURA_MINIMA), maxima));
}

const lerLargura = () => { try { const n = Number(localStorage.getItem(CHAVE_LARGURA)); return Number.isFinite(n) && n > 0 ? n : LARGURA_PADRAO; } catch { return LARGURA_PADRAO; } };
const gravarLargura = (n: number) => { try { localStorage.setItem(CHAVE_LARGURA, String(Math.round(n))); } catch { /* preferência opcional */ } };

/** Quem está desenhando o conteúdo do painel (para menus e ações saberem que já estão nele). */
export const DentroDoPainelContext = createContext(false);
export const useDentroDoPainel = () => useContext(DentroDoPainelContext);

/** Estado do painel; mora no espaço de trabalho do computador. */
export function usePainelConsulta() {
  const [historico, setHistorico] = useState<HistoricoDoPainel>(PAINEL_VAZIO);
  const abrir = useCallback((s: TabSpec) => setHistorico(h => abrirNoHistorico(h, s)), []);
  /** Abertura vinda de fora do painel (explorador, Acesso rápido, menu): o histórico começa do zero. */
  const iniciar = useCallback((s: TabSpec) => setHistorico(h => ({ pilha: [s], pos: 0, aberturas: (h.aberturas ?? 0) + 1 })), []);
  const fechar = useCallback(() => setHistorico(PAINEL_VAZIO), []);
  const ir = useCallback((pos: number) => setHistorico(h => pos >= 0 && pos < h.pilha.length ? { ...h, pos } : h), []);
  return { historico, atual: historico.pilha[historico.pos] as TabSpec | undefined, abrir, iniciar, fechar, ir };
}

export function PainelConsulta({ atual, historico, titulo, onIr, onFechar, onExpandir, ultimoFoiPainel, children }: {
  atual: TabSpec; historico: HistoricoDoPainel; titulo: string;
  /** Voltar do navegador só mexe no painel se ele foi a última coisa mexida; senão volta a página principal. */ ultimoFoiPainel?: () => boolean;
  onIr: (pos: number) => void; onFechar: () => void; onExpandir: () => void; children: ReactNode;
}) {
  const [largura, setLargura] = useState(() => limitarLargura(lerLargura(), window.innerWidth));
  const raiz = useRef<HTMLElement>(null), corpo = useRef<HTMLDivElement>(null);
  // a janela encolheu: o painel acompanha, sem gravar (a preferência volta quando houver espaço)
  useEffect(() => {
    const ajustar = () => setLargura(() => limitarLargura(lerLargura(), window.innerWidth));
    window.addEventListener("resize", ajustar); return () => window.removeEventListener("resize", ajustar);
  }, []);
  const chave = tabId(atual);
  // Voltar do navegador (e o botão do mouse): se o painel foi a última coisa mexida, recua a consulta ou o fecha; senão volta a página principal e o painel fica como está.
  const recuo = useRef({ pos: historico.pos, onIr, onFechar, ultimoFoiPainel }); recuo.current = { pos: historico.pos, onIr, onFechar, ultimoFoiPainel };
  useEffect(() => {
    const estado = window.history.state;
    return registrarVoltar(() => {
      const { pos, onIr: ir, onFechar: fechar, ultimoFoiPainel: foi } = recuo.current;
      if (foi && !foi()) return false;   // a última coisa mexida foi a página principal: o Voltar é dela
      if (pos > 0) ir(pos - 1); else fechar();
      window.history.pushState(estado, "", window.location.href);
      return true;
    });
  }, []);
  useEffect(() => { if (corpo.current) corpo.current.scrollTop = 0; }, [chave, historico.pos]);
  const arrastar = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const alca = e.currentTarget; alca.setPointerCapture(e.pointerId);
    const mover = (ev: PointerEvent) => setLargura(limitarLargura(window.innerWidth - ev.clientX, window.innerWidth));
    const soltar = () => { alca.removeEventListener("pointermove", mover); alca.removeEventListener("pointerup", soltar); alca.removeEventListener("pointercancel", soltar); setLargura(l => { gravarLargura(l); return l; }); };
    alca.addEventListener("pointermove", mover); alca.addEventListener("pointerup", soltar); alca.addEventListener("pointercancel", soltar);
  };
  const teclado = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const passo = e.shiftKey ? 80 : 24;
    const nova = e.key === "ArrowLeft" ? largura + passo : e.key === "ArrowRight" ? largura - passo : e.key === "Home" ? LARGURA_MINIMA : e.key === "End" ? window.innerWidth : null;
    if (nova === null) return;
    e.preventDefault();
    const l = limitarLargura(nova, window.innerWidth); setLargura(l); gravarLargura(l);
  };
  // um único Voltar, sempre um passo para trás: primeiro o passo interno da tela (ex.: anotação aberta), depois a consulta anterior
  const [passoInterno, setPassoInterno] = useState<{ f: () => void }>();
  const registrarInterno = useCallback((f: (() => void) | undefined) => setPassoInterno(f ? { f } : undefined), []);
  const controles = useMemo<NaCarta>(() => ({
    fechar: onFechar, expandir: onExpandir,
    voltar: passoInterno ? passoInterno.f : historico.pos > 0 ? () => onIr(historico.pos - 1) : undefined,
  }), [onFechar, onExpandir, onIr, historico.pos, passoInterno]);
  return <aside ref={raiz} className="painel-consulta" aria-label="Painel de consulta" style={{ width: largura }}
    onKeyDown={e => { if (e.key === "Escape" && !e.defaultPrevented && !(e.target as Element).closest?.("input, textarea, select, [contenteditable]")) { e.stopPropagation(); onFechar(); } }}>
    <div className="painel-consulta-alca" role="separator" aria-orientation="vertical" aria-label="Redimensionar painel de consulta" tabIndex={0}
      aria-valuemin={LARGURA_MINIMA} aria-valuemax={Math.max(LARGURA_MINIMA, window.innerWidth - PRINCIPAL_MINIMA)} aria-valuenow={largura}
      onPointerDown={arrastar} onKeyDown={teclado} onDoubleClick={() => { setLargura(limitarLargura(LARGURA_PADRAO, window.innerWidth)); gravarLargura(LARGURA_PADRAO); }}/>
    <BarraDaConsulta titulo={titulo} controles={controles}/>
    <div ref={corpo} className="painel-consulta-corpo">
      <DentroDoPainelContext.Provider value={true}><RetornoDoPainelContext.Provider value={registrarInterno}><div key={`${chave}@${historico.pos}#${historico.aberturas ?? 0}`} className="painel-consulta-pagina">{children}</div></RetornoDoPainelContext.Provider></DentroDoPainelContext.Provider>
    </div>
  </aside>;
}
