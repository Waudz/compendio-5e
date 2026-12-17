// Explorador lateral + painel principal, o mesmo para Anotações, Diário, Locais, Personagens e demais registros.
// A lateral existe mesmo vazia; cada lado tem a própria rolagem. Em grupo estreito (ou celular) mostra um lado por vez.
import { ArrowLeft, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useRetornoLocal } from "../retornoLocal";
import { ehCelular } from "./celular";
import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { RetornoDoPainelContext } from "../retornoDoPainel";
import "./explorador.css";

const MIN = 200, MAX = 460, PADRAO = 272;
const ler = (chave: string) => { try { return JSON.parse(localStorage.getItem(chave) ?? "{}") as { largura?: number; recolhida?: boolean }; } catch { return {}; } };
const rolagens = new Map<string, number>();
const limitar = (n: number) => Math.min(MAX, Math.max(MIN, Math.round(n)));

export function Explorador({ id, titulo, criar, busca, onBusca, rotuloBusca, aberto, onFechar, lateral, children, testid, estreito = "lista", semIndiceNoCelular }: {
  /** identifica a largura, o recolhimento e a rolagem guardados */
  id: string; titulo: string; criar?: ReactNode;
  busca?: string; onBusca?: (v: string) => void; rotuloBusca?: string;
  /** há um registro aberto: em grupo estreito o painel principal toma o lugar da lista */
  aberto: boolean; onFechar: () => void;
  lateral: ReactNode; children: ReactNode; testid?: string;
  /** o que um grupo estreito mostra sem registro aberto; "principal" quando o painel já é a própria lista (e traz o título da página) */
  estreito?: "lista" | "principal";
  /** no celular o painel principal já é a listagem completa: sem tela intermediária de índice */
  semIndiceNoCelular?: boolean;
}) {
  const chave = `compendio5e:explorador:${id}`;
  const [{ largura = PADRAO, recolhida = false }, definir] = useState(() => ler(chave));
  const guardar = (p: { largura?: number; recolhida?: boolean }) => definir(a => { const n = { ...a, ...p }; try { localStorage.setItem(chave, JSON.stringify(n)); } catch { /* só não lembra */ } return n; });
  const inicio = useRef<{ x: number; l: number } | null>(null);
  useRetornoNoPainel(!!aberto, onFechar);
  return <div className={`explorador${recolhida ? " recolhido" : ""}${aberto || (semIndiceNoCelular && ehCelular()) ? " aberto" : ""}${estreito === "principal" ? " painel-lista" : ""}`} data-testid={testid}>
    <div className="explorador-quadro">
      <aside className="explorador-lateral" aria-label={`Lista de ${titulo.toLowerCase()}`} style={recolhida ? undefined : { width: largura }}>
        <div className="explorador-topo">
          <button type="button" className="icon explorador-recolher" aria-label={recolhida ? "Expandir a lista" : "Recolher a lista"} aria-expanded={!recolhida} onClick={() => guardar({ recolhida: !recolhida })}>
            {recolhida ? <PanelLeftOpen size={16} aria-hidden="true"/> : <PanelLeftClose size={16} aria-hidden="true"/>}</button>
          {estreito === "principal" ? <strong>{titulo}</strong> : <h1>{titulo}</h1>}
          {criar}
        </div>
        {onBusca && <label className="explorador-busca"><span className="sr-only">{rotuloBusca}</span><input type="search" placeholder="Pesquisar" value={busca} onChange={e => onBusca(e.target.value)}/></label>}
        <div className="explorador-lista" ref={el => { if (el) el.scrollTop = rolagens.get(chave) ?? 0; }} onScroll={e => rolagens.set(chave, e.currentTarget.scrollTop)}>{lateral}</div>
      </aside>
      {!recolhida && <div className="explorador-alca" role="separator" aria-orientation="vertical" aria-label="Largura da lista" aria-valuenow={largura} aria-valuemin={MIN} aria-valuemax={MAX} tabIndex={0}
        onKeyDown={e => { const d = e.key === "ArrowLeft" ? -16 : e.key === "ArrowRight" ? 16 : 0; if (d) { e.preventDefault(); guardar({ largura: limitar(largura + d) }); } }}
        onPointerDown={e => { inicio.current = { x: e.clientX, l: largura }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={e => { if (inicio.current) guardar({ largura: limitar(inicio.current.l + e.clientX - inicio.current.x) }); }}
        onPointerUp={() => { inicio.current = null; }} onPointerCancel={() => { inicio.current = null; }}/>}
      <div className="explorador-principal">
        {aberto && ehCelular() && <RetornoDoCelular fechar={onFechar}/>}
        {aberto && <button type="button" className="btn-link explorador-voltar" onClick={onFechar}><ArrowLeft size={16} aria-hidden="true"/> {titulo}</button>}
        {children}
      </div>
    </div>
  </div>;
}

/** No celular o registro aberto volta pela seta do cabeçalho: um só botão de voltar. */
/** Dentro do painel lateral, o Voltar do topo do painel fecha o registro aberto (sem segundo botão de voltar). */
function useRetornoNoPainel(ativo: boolean, fechar: () => void) {
  const registrar = useContext(RetornoDoPainelContext), ref = useRef(fechar); ref.current = fechar;
  useEffect(() => { if (!registrar || !ativo) return; registrar(() => ref.current()); return () => registrar(undefined); }, [registrar, ativo]);
}

function RetornoDoCelular({ fechar }: { fechar: () => void }) {
  const raiz = useRef<HTMLSpanElement>(null);
  useRetornoLocal(fechar, raiz);
  return <span ref={raiz} className="sr-only" aria-hidden="true"/>;
}
