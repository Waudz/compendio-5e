// Matriz de referência das regras 5e (2014): casos com resultado calculado à parte (tabelas do SRD), sem interface.
import { describe, expect, it } from "vitest";
import type { CharacterDraft } from "../rules/character-domain";
import { sheet2014, spellSlots2014, statistics2014 } from "./regras-2014";
import { ataqueDesarmado, valoresDeClasse } from "./valoresDeClasse";

type Caso = { nome: string; classe: string; nivel: number; atributos: Partial<CharacterDraft["baseAbilities"]>; equipado?: string[] };
const rascunho = (c: Caso): CharacterDraft => ({
  id: "x", name: "Teste", ruleset: "5e-2014", catalogueVersion: "character-srd-2014-v2",
  baseAbilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10, ...c.atributos }, raceId: "human", backgroundId: "acolyte", classId: c.classe, level: c.nivel,
  decisions: [], currentHp: 1, temporaryHp: 0, spentResources: {},
  inventory: (c.equipado ?? []).map((itemId, i) => ({ id: `i${i}`, itemId, quantity: 1, equipped: true, origin: "starting" as const })) });
const calcular = (c: Caso) => { const d = rascunho(c); return { st: statistics2014(d), sh: sheet2014(d), slots: spellSlots2014(d) }; };
const valor = (st: ReturnType<typeof statistics2014>, chave: string) => st.classValues.find(v => v.chave === chave)?.valor;

describe("casos de referência por classe (SRD 5.1, 2014)", () => {
  it("monge 3, Des 16 e Sab 14: CA 15, 3 de Ki, CD de Ki 12, desarmado +5 e 1d4+3", () => {
    const { st, sh } = calcular({ nome: "monge", classe: "monk", nivel: 3, atributos: { dex: 16, wis: 14 } });
    expect(st.ac).toBe(15); expect(sh.resources.kiPoints.maximum).toBe(3); expect(valor(st, "cd-ki")).toBe("12");
    expect(st.attacks.find(a => a.id === "unarmed")).toMatchObject({ bonus: 5, damage: "1d4", damageBonus: 3 });
  });
  it("monge: o dado de Artes Marciais cresce (d4, d6, d8, d10) e o golpe vira mágico no nível 6", () => {
    const dado = (nivel: number) => calcular({ nome: "m", classe: "monk", nivel, atributos: { dex: 14 } }).st.attacks.find(a => a.id === "unarmed")!;
    expect([1, 5, 11, 17].map(n => dado(n).damage)).toEqual(["1d4", "1d6", "1d8", "1d10"]);
    expect(dado(5).tipo).not.toMatch(/mágico/); expect(dado(6).tipo).toMatch(/mágico/);
  });
  it("personagem comum: ataque desarmado proficiente, 1 + Força de dano contundente, sem dado", () => {
    const a = ataqueDesarmado({ str: 16, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, 2, "fighter", 1, undefined);
    expect(a).toMatchObject({ bonus: 5, dado: "—", bonusDano: 4, tipo: "contundente", artesMarciais: false });
  });
  it("guerreiro 5, For 18 e espada longa: +7, 1d8+4 e dois ataques por ação", () => {
    const { st } = calcular({ nome: "g", classe: "fighter", nivel: 5, atributos: { str: 18 }, equipado: ["longsword"] });
    expect(st.attacks.find(a => a.id === "longsword")).toMatchObject({ bonus: 7, damage: "1d8", damageBonus: 4 });
    expect(valor(st, "ataques-por-acao")).toBe("2");
  });
  it("mago 5, Int 18: CD 15, ataque +7, espaços 4/3/2", () => {
    const { st, slots } = calcular({ nome: "mg", classe: "wizard", nivel: 5, atributos: { int: 18 } });
    expect(st.spellDc).toBe(15); expect(st.spellAttack).toBe(7); expect(slots.slice(0, 3)).toEqual([4, 3, 2]);
  });
  it("ladino 5: Ataque Furtivo 3d6", () => { expect(valor(calcular({ nome: "l", classe: "rogue", nivel: 5, atributos: {} }).st, "furtivo")).toBe("3d6"); });
  it("paladino 5: Imposição das Mãos 25 PV", () => { expect(calcular({ nome: "p", classe: "paladin", nivel: 5, atributos: {} }).sh.resources["lay-on-hands"].maximum).toBe(25); });
  it("bruxo 5: dois espaços de Magia de Pacto de 3º círculo", () => { expect(calcular({ nome: "b", classe: "warlock", nivel: 5, atributos: {} }).sh.resources["spell-slot-3"].maximum).toBe(2); });
  it("bárbaro 5: 3 Fúrias, dano +2 e dois ataques por ação", () => {
    const { st, sh } = calcular({ nome: "bb", classe: "barbarian", nivel: 5, atributos: {} });
    expect(sh.resources.rageCount.maximum).toBe(3); expect(valor(st, "furia-dano")).toBe("+2"); expect(valor(st, "ataques-por-acao")).toBe("2");
  });
  it("bardo: Inspiração de Bardo d6 no nível 1, d8 no 5, d10 no 10 e d12 no 15", () => {
    const d = (n: number) => valor(calcular({ nome: "bd", classe: "bard", nivel: n, atributos: {} }).st, "inspiracao");
    expect([1, 5, 10, 15].map(d)).toEqual(["d6", "d8", "d10", "d12"]);
  });
  it("valores de classe não aparecem para quem não tem a característica", () => {
    expect(valoresDeClasse("wizard", 5, { str: 10, dex: 10, con: 10, int: 18, wis: 10, cha: 10 }, 3, {})).toEqual([]);
  });
});
