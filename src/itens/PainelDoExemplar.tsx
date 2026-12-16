/** O item do inventário aberto no painel lateral: a janela continua pertencendo à ficha (estado e ações vivos) e é desenhada aqui por um portal. */
import { useCallback, useSyncExternalStore } from 'react';
import './painelDoExemplar.css';

const anfitrioes = new Map<string, HTMLElement>(), ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach(f => f());
/** Chave do exemplar no painel: personagem + id da instância. */
export const chaveDoExemplar = (personagemId: string, instancia: string) => `${personagemId}:${instancia}`;
export const useAnfitriaoDoExemplar = (chave: string) => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => anfitrioes.get(chave) ?? null);

export function PaginaDoExemplar({ id }: { id: string }) {
  const ref = useCallback((el: HTMLDivElement | null) => { if (el) anfitrioes.set(id, el); else anfitrioes.delete(id); avisar(); }, [id]);
  return <div className="content pagina-exemplar"><div ref={ref} className="exemplar-anfitriao"/><p className="muted exemplar-vazio">Abra um item pelo inventário para vê-lo aqui.</p></div>;
}
