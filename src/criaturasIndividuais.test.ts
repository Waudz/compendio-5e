import { describe, expect, it } from "vitest";
import { adicionarCriaturas, duplicarParticipante, editarVarios, enviarParaCombate, combateVazio, lootEmVarios, removerVarios, separarGrupo, type Encontro } from "./combate";

const vazio = (): Encontro => ({ id: "e1", nome: "Covil", participantes: [] });
const monstro = { nome: "Goblin", pv: 7, ca: 15, ref: { tipo: "monstro" as const, id: "goblin" } };

describe("criaturas individuais do encontro", () => {
  it("a quantidade só vale na criação: cinco goblins viram Goblin 1 a 5, cada um com id próprio", () => {
    const e = adicionarCriaturas(vazio(), monstro, 5);
    expect(e.participantes.map(p => p.nome)).toEqual(["Goblin 1", "Goblin 2", "Goblin 3", "Goblin 4", "Goblin 5"]);
    expect(new Set(e.participantes.map(p => p.id)).size).toBe(5);
    expect(e.participantes.every(p => p.quantidade === 1 && p.pv === 7 && p.ref?.id === "goblin")).toBe(true);
    expect(adicionarCriaturas(e, monstro, 2).participantes.map(p => p.nome).slice(5)).toEqual(["Goblin 6", "Goblin 7"]);
  });
  it("duplicar numera o nome, copia o loot com ids novos e não duplica NPC", () => {
    let e = adicionarCriaturas(vazio(), monstro, 1);
    e = lootEmVarios(e, [e.participantes[0].id], [{ id: "l", nome: "Dente", quantidade: 1 }]);
    const d = duplicarParticipante(e, e.participantes[0].id);
    expect(d.participantes.map(p => p.nome)).toEqual(["Goblin 1", "Goblin 2"]);
    expect(d.participantes[1].loot?.[0]).toMatchObject({ nome: "Dente" }); expect(d.participantes[1].loot?.[0].id).not.toBe(d.participantes[0].loot?.[0].id);
    const npc: Encontro = { ...vazio(), participantes: [{ id: "n", nome: "Aldric", quantidade: 1, ref: { tipo: "npc", id: "x" } }] };
    expect(duplicarParticipante(npc, "n")).toBe(npc);
    expect(adicionarCriaturas(vazio(), { nome: "Aldric", ref: { tipo: "npc", id: "x" } }, 3)).toEqual(vazio());
  });
  it("lote: PV/CA, loot e remoção atingem só as marcadas; valor inválido não muda nada", () => {
    const e = adicionarCriaturas(vazio(), monstro, 3), [a, b, c] = e.participantes.map(p => p.id);
    const pv = editarVarios(e, [a, b], { pv: 20, ca: 12 });
    expect(pv.participantes.map(p => [p.pv, p.ca])).toEqual([[20, 12], [20, 12], [7, 15]]);
    expect(editarVarios(e, [a, b], { pv: 0 })).toBe(e);
    const l = lootEmVarios(e, [a, c], [{ id: "x", nome: "Moedas", quantidade: 5, moeda: "gp" }]);
    expect(l.participantes.map(p => p.loot?.length ?? 0)).toEqual([1, 0, 1]);
    expect(removerVarios(e, [a, c]).participantes.map(p => p.id)).toEqual([b]);
  });
  it("grupo antigo vira indivíduos com o que já tinha; com estado atual não separa", () => {
    const g: Encontro = { ...vazio(), participantes: [{ id: "g", nome: "Lobo", quantidade: 3, pv: 11, individuais: { "2": { nome: "Lobo alfa", pv: 20 } } }] };
    const s = separarGrupo(g, "g");
    expect(s.participantes.map(p => [p.nome, p.pv, p.quantidade])).toEqual([["Lobo 1", 11, 1], ["Lobo alfa", 20, 1], ["Lobo 3", 11, 1]]);
    expect(separarGrupo({ ...g, atual: { criaturas: [] } }, "g").participantes).toHaveLength(1);
  });
  it("o envio usa a iniciativa escolhida e não entra duas vezes no combate", () => {
    const e = adicionarCriaturas(vazio(), monstro, 2), [a, b] = e.participantes.map(p => p.id);
    const c = enviarParaCombate(combateVazio(), { ...e, selecao: [`${a}#1`, `${b}#1`], iniciativas: { [`${a}#1`]: 17 } });
    expect(c.combatentes.map(x => [x.nome, x.iniciativa]).sort()).toEqual([["Goblin 1", 17], ["Goblin 2", undefined]]);
    expect(enviarParaCombate(c, { ...e, selecao: [`${a}#1`] }).combatentes).toHaveLength(2);
  });
});
