/** Título que um explorador dá à aba onde está aberto: acompanha o registro mostrado no painel, não o que abriu a aba. Só em memória. */
import { useSyncExternalStore } from "react";

const titulos = new Map<string, string>(), ouvintes = new Set<() => void>();
let versao = 0;
export function definirTituloDaAba(aba: string, titulo: string | null) {
  if ((titulos.get(aba) ?? null) === titulo) return;
  if (titulo === null) titulos.delete(aba); else titulos.set(aba, titulo);
  versao++; ouvintes.forEach(f => f());
}
export const tituloDaAba = (aba: string) => titulos.get(aba);
export const useVersaoTituloDaAba = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => versao);
