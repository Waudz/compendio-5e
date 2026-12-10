/** Memória de tela: o que já foi mostrado reaparece na hora, enquanto a releitura roda ao fundo. Só vive nesta aba (nada em disco) e
 *  fica presa ao objeto de acesso aos dados; a chave leva usuário, campanha e papel, para um nunca ver o que é do outro. */
const guardado = new WeakMap<object, Map<string, unknown>>();
export type Memoria = { dono: object; chave: string };
export const lembrado = <T,>(m: Memoria | undefined): T | undefined => (m ? (guardado.get(m.dono)?.get(m.chave) as T | undefined) : undefined);
export function lembrar(m: Memoria | undefined, valor: unknown): void {
  if (!m) return;
  let mapa = guardado.get(m.dono);
  if (!mapa) guardado.set(m.dono, (mapa = new Map()));
  mapa.set(m.chave, valor);
}
