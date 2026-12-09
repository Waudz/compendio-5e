import { describe, expect, it } from "vitest";
import { adotarAvulsos } from "./avulsos";
import { proximoTurno, turnoAnterior, type Combatente, type Encontro, type EstadoCombate } from "./combate";
import { sincronizarComCombate } from "./estadoEncontro";

const c = (id: string, iniciativa: number, extra: Partial<Combatente> = {}): Combatente => ({ id, nome: id, iniciativa, lado: "inimigo", pv: 5, pvMax: 5, ...extra });

describe("turnos", () => {
  const e: EstadoCombate = { combatentes: [c("pj", 20, { lado: "aliado", pv: 0 }), c("morto", 15, { pv: 0 }), c("vivo", 10)], turno: "pj", rodada: 1 };
  it("pula inimigo sem PV, mantém o aliado a 0 PV e devolve quem se recupera", () => {
    expect(proximoTurno(e).turno).toBe("vivo");
    expect(proximoTurno({ ...e, turno: "vivo" })).toMatchObject({ turno: "pj", rodada: 2 });
    expect(turnoAnterior({ ...e, turno: "vivo", rodada: 2 }).turno).toBe("pj");
    expect(proximoTurno({ ...e, combatentes: e.combatentes.map(x => (x.id === "morto" ? { ...x, pv: 2 } : x)) }).turno).toBe("morto");
  });
  it("sem ninguém apto, nada muda", () => {
    const nada: EstadoCombate = { combatentes: [c("a", 2, { pv: 0 })], turno: "a", rodada: 3 };
    expect(proximoTurno(nada)).toBe(nada);
  });
});

describe("criatura adicionada pela Iniciativa", () => {
  const enc: Encontro = { id: "e", nome: "Aranhas", estado: "em_combate", participantes: [{ id: "p", nome: "Aranha", quantidade: 1 }], atual: { criaturas: [{ id: "p#1", participanteId: "p", nome: "Aranha", situacao: "viva", noCombate: true }] } };
  const combate: EstadoCombate = { combatentes: [c("a", 12, { encontro: { encontroId: "e", criaturaId: "p#1" } }), c("novo", 8, { nome: "Abocanhador", pv: 0 }), c("pj", 5, { lado: "aliado" })], turno: "a", rodada: 1 };
  it("passa a fazer parte do encontro, sem duplicar, e continua nele depois de finalizar", () => {
    const chegaram = new Set(["novo", "pj"]);
    const a = adotarAvulsos([enc], combate, chegaram)!;
    expect(a.encontro.participantes.map(p => p.nome)).toEqual(["Aranha", "Abocanhador"]);
    expect(adotarAvulsos([a.encontro], combate, chegaram)!.encontro.atual!.criaturas).toHaveLength(2);
    const ligado = { ...combate, combatentes: combate.combatentes.map(x => (a.vinculos.has(x.id) ? { ...x, encontro: { encontroId: "e", criaturaId: a.vinculos.get(x.id)! } } : x)) };
    const fim = sincronizarComCombate(a.encontro, ligado, true);
    expect(fim.atual!.criaturas[1]).toMatchObject({ nome: "Abocanhador", pv: 0, situacao: "derrotada" });
  });
});
