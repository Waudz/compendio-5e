/** Histórico do registro aberto num explorador (lista → registro → outro registro), com avançar. `undefined` é a lista. */
export type HistoricoDeSelecao<T> = { atual: T | undefined; passado: (T | undefined)[]; futuro: (T | undefined)[] };
export const novoHistorico = <T,>(): HistoricoDeSelecao<T> => ({ atual: undefined, passado: [], futuro: [] });
/** Abrir o que já está aberto não cria passo. */
export function abrirNoHistorico<T>(h: HistoricoDeSelecao<T>, novo: T | undefined, mesmo: (a: T, b: T) => boolean = Object.is): HistoricoDeSelecao<T> {
  if (novo === undefined ? h.atual === undefined : h.atual !== undefined && mesmo(h.atual, novo)) return h;
  return { atual: novo, passado: [...h.passado.slice(-39), h.atual], futuro: [] };
}
export const voltarNoHistorico = <T,>(h: HistoricoDeSelecao<T>): HistoricoDeSelecao<T> => (h.passado.length
  ? { atual: h.passado[h.passado.length - 1], passado: h.passado.slice(0, -1), futuro: [h.atual, ...h.futuro] } : h);
export const avancarNoHistorico = <T,>(h: HistoricoDeSelecao<T>): HistoricoDeSelecao<T> => (h.futuro.length
  ? { atual: h.futuro[0], passado: [...h.passado, h.atual], futuro: h.futuro.slice(1) } : h);
