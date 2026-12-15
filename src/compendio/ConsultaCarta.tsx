/** Consulta: no computador, abre no painel lateral de consulta (PainelConsulta), sem trocar a página principal.
 *  No celular não há painel: o mesmo conteúdo abre como página. */
import { createContext, useCallback, useContext } from 'react';
import type { TabSpec } from '../workspace';
import { ArrowLeft, ArrowRight, Maximize2, X } from 'lucide-react';
import './carta.css';

export type NaCarta = { fechar: () => void; expandir: () => void; voltar?: () => void; avancar?: () => void };
export const NaCartaContext = createContext<NaCarta | null>(null);
export const AbrirCartaContext = createContext<((s: TabSpec) => void) | null>(null);
export const useNaCarta = () => useContext(NaCartaContext);

/** Ficha de criatura (do Bestiário ou de um NPC): ocupa a janela de consulta com barra própria. */
export const ehFichaDeCriatura = (s: TabSpec) => s.kind === 'ficha' || s.kind === 'npc' || s.kind === 'monstro' || (s.kind === 'item' && s.ref.startsWith('monstro:'));
/** Destinos de consulta: abrem no pop-up. A navegação direta da própria ficha não passa por este helper; categorias e editores continuam sendo navegação. */
export const ehConsulta = (s: TabSpec) => ['registro', 'identidade', 'magia', 'regra', 'npc', 'monstro', 'item', 'ficha'].includes(s.kind);

/** Clique normal em um registro: abre no painel de consulta quando há um; senão navega na própria aba. */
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
