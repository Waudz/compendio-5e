import { describe, expect, it } from "vitest";
import { adicionar, agirNoCombatente, combateVazio, enviarParaCombate, lerCombate, lerEncontros, type Encontro } from "../combate";
import { agirNoEncontro, sincronizarComCombate } from "../estadoEncontro";
import { agirNaCriatura } from "./criatura";

const encontro: Encontro = { id: "e", nome: "Ninho", participantes: [
  { id: "a", nome: "Aranha Gigante 1", quantidade: 1, pv: 26, ca: 14, ref: { tipo: "monstro", id: "giant-spider" } },
  { id: "b", nome: "Aranha Gigante 2", quantidade: 1, pv: 26, ca: 14, ref: { tipo: "monstro", id: "giant-spider" } },
] };

describe("estado de combate da criatura sem ficha", () => {
  it("PV temporários absorvem o dano antes dos PV, e a cura respeita o máximo", () => {
    const comTemp = agirNaCriatura({ pv: 26, pvMax: 26 }, { tipo: "temporarios", valor: 5 });
    expect(agirNaCriatura(comTemp, { tipo: "dano", valor: 8 })).toEqual({ pv: 23, pvMax: 26 });
    expect(agirNaCriatura({ pv: 20, pvMax: 26 }, { tipo: "cura", valor: 50 })).toEqual({ pv: 26, pvMax: 26 });
  });
  it("exaustão 4 reduz o PV à metade do máximo sem alterar o máximo guardado", () => {
    expect(agirNaCriatura({ pv: 26, pvMax: 26 }, { tipo: "exaustao", nivel: 4 })).toEqual({ pv: 13, pvMax: 26, exaustao: 4 });
  });
  it("afeta só a instância escolhida, inclusive depois de gravar e reler", () => {
    let enc = agirNoEncontro(encontro, "a#1", { tipo: "dano", valor: 10 });
    enc = agirNoEncontro(enc, "a#1", { tipo: "modificadores", lista: [{ id: "m", nome: "Escudo", alvo: "ac", valor: 2 }] });
    const [a, b] = lerEncontros(JSON.stringify([enc]))[0].atual!.criaturas;
    expect([a.pv, a.modificadores?.[0].valor, b.pv, b.modificadores]).toEqual([16, 2, 26, undefined]);
    expect(enc.participantes).toEqual(encontro.participantes);
  });
  it("leva o estado ao combate, e o que muda lá volta para o encontro (inclusive o que foi removido)", () => {
    let enc = agirNoEncontro(encontro, "a#1", { tipo: "temporarios", valor: 4 });
    enc = agirNoEncontro(enc, "a#1", { tipo: "exaustao", nivel: 1 });
    const combate = lerCombate(JSON.stringify(enviarParaCombate(combateVazio(), enc)));
    const alvo = combate.combatentes.find(c => c.encontro?.criaturaId === "a#1")!;
    expect([alvo.temp, alvo.exaustao]).toEqual([4, 1]);
    const depois = agirNoCombatente(agirNoCombatente(combate, alvo.id, { tipo: "dano", valor: 6 }), alvo.id, { tipo: "exaustao", nivel: 0 });
    const volta = sincronizarComCombate({ ...enc, estado: "em_combate" }, depois).atual!.criaturas[0];
    expect([volta.pv, volta.temp, volta.exaustao]).toEqual([24, undefined, undefined]);
  });
  it("quem entra sem estado extra não ganha campos novos", () => {
    const e = adicionar(combateVazio(), { id: "x", nome: "Lobo", iniciativa: 1, lado: "inimigo", pv: 11, pvMax: 11 });
    expect(Object.keys(e.combatentes[0]).sort()).toEqual(["id", "iniciativa", "lado", "nome", "pv", "pvMax"]);
  });
});
