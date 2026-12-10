// Estado de combate de uma criatura SEM ficha (monstro de encontro ou da Iniciativa). As regras de dano, cura, PV temporários e condições
// são as mesmas da ficha de personagem (`aplicarAcao`); aqui só se lê e grava no próprio combatente ou na criatura do encontro, sem cópia à parte.
import { ROTULO_ALVO, pvMaximoComExaustao, type ModTemporario } from "../ficha/estadoJogo";
import { aplicarAcao, type AcaoVital } from "./vitais";

export type EstadoCriatura = { pv?: number; pvMax?: number; temp?: number; condicoes?: string[]; exaustao?: number; modificadores?: ModTemporario[] };
export type AcaoCriatura =
  | { tipo: "dano" | "cura" | "temporarios" | "definir"; valor: number }
  | { tipo: "condicao"; nome: string; ativa: boolean }
  | { tipo: "exaustao"; nivel: number }
  | { tipo: "modificadores"; lista: ModTemporario[] };

export const MAX_MODIFICADORES = 20;
/** Leitura segura dos modificadores guardados no combate ou no encontro. */
export function lerModificadores(v: unknown): ModTemporario[] {
  return Array.isArray(v) ? v.slice(0, MAX_MODIFICADORES).flatMap(x => (x && typeof x === "object" && typeof x.id === "string" && x.id && typeof x.alvo === "string" && x.alvo in ROTULO_ALVO && Number.isInteger(x.valor) && x.valor !== 0 && Math.abs(x.valor) <= 30
    ? [{ id: x.id.slice(0, 60), nome: typeof x.nome === "string" ? x.nome.slice(0, 60) : "", alvo: x.alvo as ModTemporario["alvo"], valor: x.valor as number }] : [])) : [];
}
export const lerExaustao = (v: unknown): number => (typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 6 ? v : 0);

/** A criatura com a ação aplicada. Campos vazios saem do objeto (o combate e o encontro gravam só o que existe). */
export function agirNaCriatura<T extends EstadoCriatura>(c: T, a: AcaoCriatura): T {
  const { temp: _t, condicoes: _c, exaustao: _e, modificadores: _m, ...resto } = c; void _t; void _c; void _e; void _m;
  let { pv } = c, temp = c.temp ?? 0, condicoes = c.condicoes ?? [], exaustao = c.exaustao ?? 0, modificadores = c.modificadores ?? [];
  if (a.tipo === "exaustao") { if (Number.isInteger(a.nivel) && a.nivel >= 0 && a.nivel <= 6) exaustao = a.nivel; }
  else if (a.tipo === "modificadores") modificadores = lerModificadores(a.lista);
  else if (a.tipo === "condicao") condicoes = aplicarAcao({ pv: pv ?? 1, temp, condicoes, morte: { sucessos: 0, falhas: 0 } }, a).condicoes;
  else if (c.pvMax) {
    const maximo = pvMaximoComExaustao(c.pvMax, exaustao);
    const acao: AcaoVital = a.tipo === "dano" || a.tipo === "temporarios" ? { tipo: a.tipo, valor: a.valor } : { tipo: a.tipo === "cura" ? "cura" : "definir", valor: a.valor, maximo };
    const v = aplicarAcao({ pv: pv ?? c.pvMax, temp, condicoes, morte: { sucessos: 0, falhas: 0 } }, acao);
    pv = v.pv; temp = v.temp; condicoes = v.condicoes;
  }
  // exaustão 4 ou mais reduz o máximo pela metade: o PV atual acompanha
  if (c.pvMax && pv !== undefined) pv = Math.min(pv, pvMaximoComExaustao(c.pvMax, exaustao));
  return { ...resto, ...(pv !== undefined ? { pv } : {}), ...(temp > 0 ? { temp } : {}), ...(condicoes.length ? { condicoes } : {}), ...(exaustao ? { exaustao } : {}), ...(modificadores.length ? { modificadores } : {}) } as T;
}
