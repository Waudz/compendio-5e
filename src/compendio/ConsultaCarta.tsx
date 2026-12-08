/** Consulta em carta (desktop): janela sobre o conteúdo da própria aba, centralizada no grupo. A página de baixo continua
 *  montada, então filtros e rolagem ficam como estavam. No celular não há hospedeiro: o mesmo conteúdo abre como página. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { TabSpec } from '../workspace';
import { ArrowLeft, ArrowRight, Maximize2, X } from 'lucide-react';
import { estaVisivel, registrarVoltar } from '../voltarInterno';
import './carta.css';

export type NaCarta = { fechar: () => void; expandir: () => void; voltar?: () => void; avancar?: () => void };
export const NaCartaContext = createContext<NaCarta | null>(null);
export const AbrirCartaContext = createContext<((s: TabSpec) => void) | null>(null);
export const useNaCarta = () => useContext(NaCartaContext);

/** Ficha de criatura (do Bestiário ou de um NPC): ocupa a janela de consulta com barra própria. */
export const ehFichaDeCriatura = (s: TabSpec) => s.kind === 'ficha' || s.kind === 'npc' || s.kind === 'monstro' || (s.kind === 'item' && s.ref.startsWith('monstro:'));
/** Destinos de consulta: abrem no pop-up. A navegação direta da própria ficha não passa por este helper; categorias e editores continuam sendo navegação. */
export const ehConsulta = (s: TabSpec) => ['registro', 'identidade', 'magia', 'regra', 'npc', 'monstro', 'item', 'ficha'].includes(s.kind);

/** Clique normal em um registro: abre a carta quando há hospedeiro; senão navega na própria aba. */
export function useAbrirConsulta(onOpenContent: (s: TabSpec) => void) {
  const abrir = useContext(AbrirCartaContext);
  return useCallback((s: TabSpec) => { if (abrir && ehConsulta(s)) abrir(s); else onOpenContent(s); }, [abrir, onOpenContent]);
}

export function BarraDaConsulta({ titulo, controles }: { titulo?: string; controles: NaCarta }) {
  return <div className="carta-barra">
    {controles.voltar && <button type="button" className="carta-icone" aria-label="Voltar à consulta anterior" title="Voltar" onClick={controles.voltar}><ArrowLeft size={16}/></button>}
    {controles.avancar && <button type="button" className="carta-icone" aria-label="Avançar à consulta seguinte" title="Avançar" onClick={controles.avancar}><ArrowRight size={16}/></button>}
    <span className="carta-barra-titulo">{titulo}</span>
    <button type="button" className="carta-icone" aria-label="Maximizar" title="Abrir como página" onClick={controles.expandir}><Maximize2 size={15}/></button>
    <button type="button" className="carta-icone" aria-label="Fechar consulta" title="Fechar" onClick={controles.fechar}><X size={16}/></button>
  </div>;
}

export function CartaHost({ children, onOpenContent, renderizar }: {
  children: ReactNode;
  /** Navegação da aba que hospeda a carta. */
  onOpenContent: (s: TabSpec) => void;
  renderizar: (s: TabSpec, onOpenContent: (s: TabSpec) => void) => ReactNode;
}) {
  // Histórico de uma única janela: voltar e avançar sem empilhar consultas.
  const [{ pilha, pos }, setHistorico] = useState<{ pilha: TabSpec[]; pos: number }>({ pilha: [], pos: 0 });
  const topo = pilha[pos];
  const caixa = useRef<HTMLDivElement>(null), origem = useRef<HTMLElement | null>(null);
  const fechar = useCallback(() => setHistorico({ pilha: [], pos: 0 }), []);
  const abrir = useCallback((s: TabSpec) => {
    origem.current = document.activeElement as HTMLElement | null;
    setHistorico({ pilha: [s], pos: 0 });
  }, []);
  /** Dentro da carta: outra consulta empilha; o resto fecha a carta e navega na aba. Voltar ao índice só fecha. */
  const navegar = useCallback((s: TabSpec) => {
    if (ehConsulta(s)) { setHistorico(h => ({ pilha: [...h.pilha.slice(0, h.pos + 1), s], pos: h.pos + 1 })); return; }
    fechar();
    if (!(s.kind === 'secao' && s.ref === 'compendio')) onOpenContent(s);
  }, [onOpenContent, fechar]);
  const aberta = !!topo, chave = topo ? `${topo.kind}:${topo.ref}` : '';
  useEffect(() => { if (chave) { caixa.current?.focus(); if (caixa.current) caixa.current.scrollTop = 0; } }, [chave]);
  // Voltar do navegador com a carta aberta só fecha a carta: a página de baixo fica onde estava.
  useEffect(() => {
    if (!aberta) return;
    return registrarVoltar(() => {
      if (!estaVisivel(caixa.current)) return false;
      fechar();
      setTimeout(() => window.history.go(1), 0);
      return true;
    });
  }, [aberta, fechar]);
  const estava = useRef(false);
  useEffect(() => { if (estava.current && !aberta) origem.current?.focus?.({ preventScroll: true }); estava.current = aberta; }, [aberta]);
  const controles = useMemo<NaCarta | null>(() => topo ? {
    fechar,
    expandir: () => { fechar(); onOpenContent(topo); },
    voltar: pos > 0 ? () => setHistorico(h => ({ ...h, pos: h.pos - 1 })) : undefined,
    avancar: pos < pilha.length - 1 ? () => setHistorico(h => ({ ...h, pos: h.pos + 1 })) : undefined,
  } : null, [topo, pos, pilha.length, fechar, onOpenContent]);
  return <div className="carta-host">
    <AbrirCartaContext.Provider value={abrir}>
      <div className="carta-fundo-conteudo" {...(aberta ? ({ inert: "" } as object) : {})}>{children}</div>
    </AbrirCartaContext.Provider>
    {topo && <div className="carta-camada" onPointerDown={e => { if (e.target === e.currentTarget) fechar(); }}>
      <div ref={caixa} className={ehFichaDeCriatura(topo) || topo.kind === 'ficha' ? 'carta-janela carta-janela-ficha' : 'carta-janela'} role="dialog" aria-label="Consulta do Compêndio" tabIndex={-1}
        onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); fechar(); } }}>
        {ehFichaDeCriatura(topo) && controles && <BarraDaConsulta titulo={topo.title} controles={controles}/>}
        {/* a ficha usa só a barra acima: a carta narrativa dentro dela não repete os controles */}
        <NaCartaContext.Provider value={ehFichaDeCriatura(topo) ? null : controles}>
          <AbrirCartaContext.Provider value={navegar}>
            <div key={chave}>{renderizar(topo, navegar)}</div>
          </AbrirCartaContext.Provider>
        </NaCartaContext.Provider>
      </div>
    </div>}
  </div>;
}
