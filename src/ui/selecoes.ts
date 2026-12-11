import type { HistoricoDeSelecao } from "./historicoDeSelecao";

/** Seleções dos exploradores por sessão (cliente), para nada vazar entre contas. */
let sessoes = new WeakMap<object, Map<string, HistoricoDeSelecao<unknown>>>();
const semConta = {};
export function selecoesDe(client: object | null | undefined) {
  const dono = client ?? semConta;
  let mapa = sessoes.get(dono);
  if (!mapa) sessoes.set(dono, mapa = new Map());
  return mapa;
}
export const limparSelecoes = () => { sessoes = new WeakMap(); };
