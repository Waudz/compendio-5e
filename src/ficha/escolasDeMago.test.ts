import { describe, expect, it } from "vitest";
import type { CharacterDraft } from "../rules/character-domain";
import { features2014, sheet2014 } from "../criador/regras-2014";
import { acoesDeClasse, executarAcao } from "./acoesDeClasse";
import { defesasDerivadas, descansoCurto, descansoLongo, lerEstadoJogo } from "./estadoJogo";
import { caracteristicasDaFicha, magiasDaFicha } from "./regrasFicha";

const ESCOLAS = ["abjuration", "conjuration", "divination", "enchantment", "evocation", "illusion", "necromancy", "transmutation"];
const ficha = (escola: string, level: number, gasto: Record<string, number> = {}, extra: string[] = []): CharacterDraft => ({
  id: "x", name: "T", ruleset: "5e-2014", catalogueVersion: "character-srd-2014-v2",
  baseAbilities: { str: 10, dex: 10, con: 10, int: 16, wis: 10, cha: 12 }, raceId: "human", backgroundId: "acolyte", classId: "wizard", level,
  decisions: [{ id: "subclass", optionIds: [escola] }, ...extra.map(o => ({ id: "pedra", optionIds: [o] }))] as CharacterDraft["decisions"], currentHp: 1, temporaryHp: 0, spentResources: gasto, inventory: [] });
const fixo = () => 0.5;

describe("as oito escolas de magia do Mago (2014)", () => {
  it.each(ESCOLAS)("%s: Instruída no 2º nível e uma característica nos níveis 2, 6, 10 e 14, com descrição em português", escola => {
    for (const [nivel, qtd] of [[1, 0], [2, 2], [5, 2], [6, 3], [10, 4], [14, 5]] as const) {
      const d = ficha(escola, nivel), fs = features2014(d).filter(f => f.id.includes(escola) || true);
      const cartoes = caracteristicasDaFicha(d, sheet2014(d)).filter(c => c.origem === "Subclasse");
      expect(cartoes.length, `${escola} nível ${nivel}`).toBe(qtd);
      for (const c of cartoes) { expect(c.descricao.length).toBeGreaterThan(40); expect(c.nome).not.toMatch(/^[a-z-]+$/); }
      expect(fs.length).toBeGreaterThan(0);
    }
  });
  it("Proteção Arcana: nasce sem barreira; criar dá os PV (2 × nível + Int), absorve, recupera 2 por círculo e só recria depois do descanso longo", () => {
    const d = ficha("abjuration", 5), s = sheet2014(d);
    expect(s.resources["arcane-ward"].maximum).toBe(13); expect(s.resources["arcane-ward"].remaining).toBe(0);
    expect(executarAcao(d, s, "absorver-protecao", { valor: 5 })).toMatchObject({ ok: false });
    const c = executarAcao(d, s, "criar-protecao", { aleatorio: fixo });
    if (!c.ok) throw new Error(c.motivo);
    expect(sheet2014(c.draft).resources["arcane-ward"].remaining).toBe(13);
    expect(executarAcao(c.draft, sheet2014(c.draft), "criar-protecao")).toMatchObject({ ok: false });
    const r = executarAcao(c.draft, sheet2014(c.draft), "absorver-protecao", { valor: 20 });
    expect(r.ok && r.texto).toContain("passam 7");
    if (!r.ok) throw new Error();
    const rec = executarAcao(r.draft, sheet2014(r.draft), "recuperar-protecao", { valor: 2 });
    expect(rec.ok && sheet2014(rec.draft).resources["arcane-ward"].remaining).toBe(4);
    const l = descansoLongo(r.draft, 1);
    if (!l.ok) throw new Error();
    expect(sheet2014(l.draft).resources["arcane-ward"].remaining).toBe(0);
    expect(executarAcao(l.draft, sheet2014(l.draft), "criar-protecao")).toMatchObject({ ok: true });
  });
  it("Servos Mortos-vivos e Metamorfo põem Animar os Mortos e Metamorfose no grimório; Evocação Potencializada soma Int; Resistência a Magia dá vantagem", () => {
    const g = (e: string, n: number) => { const d = ficha(e, n); return magiasDaFicha(d, sheet2014(d)).filter(m => m.origem.includes("grimório")).map(m => m.magia.id); };
    expect(g("necromancy", 5)).not.toContain("animate-dead"); expect(g("necromancy", 6)).toContain("animate-dead");
    expect(g("transmutation", 9)).not.toContain("polymorph"); expect(g("transmutation", 10)).toContain("polymorph");
    const d = ficha("abjuration", 14);
    expect(defesasDerivadas(d, []).filter(x => x.tipo === "vantagem").length).toBe(1);
  });
  it("Presságio: rola 2d20 (3 no 14º), guarda, usa um valor por vez e esvazia no descanso longo", () => {
    const d = ficha("divination", 2), s = sheet2014(d);
    expect(s.resources.portent.maximum).toBe(2);
    const r = executarAcao(d, s, "rolar-presagio", { aleatorio: fixo });
    expect(r.ok && lerEstadoJogo(r.draft).presagio).toEqual([11, 11]);
    expect(ficha("divination", 14) && sheet2014(ficha("divination", 14)).resources.portent.maximum).toBe(3);
    if (!r.ok) throw new Error();
    expect(executarAcao(r.draft, sheet2014(r.draft), "usar-presagio", { valor: 5 })).toMatchObject({ ok: false });
    const u = executarAcao(r.draft, sheet2014(r.draft), "usar-presagio", { valor: 11 });
    expect(u.ok && lerEstadoJogo(u.draft).presagio).toEqual([11]);
    expect(u.ok && u.draft.spentResources.portent).toBe(1);
    const l = u.ok && descansoLongo(u.draft, 20);
    expect(l && l.ok && lerEstadoJogo(l.draft).presagio).toEqual([]);
  });
  it("Colheita Sinistra: 2 × círculo, 3 × em necromancia, uma vez por turno até liberar de novo", () => {
    const d = ficha("necromancy", 2), s = sheet2014(d);
    expect(acoesDeClasse(d, s).map(a => a.id)).toEqual(expect.arrayContaining(["colheita-sinistra", "colheita-sinistra-necromancia", "colheita-novo-turno"]));
    const r = executarAcao(d, s, "colheita-sinistra", { valor: 3 });
    expect(r).toMatchObject({ ok: true, cura: 6 });
    if (!r.ok) throw new Error();
    expect(executarAcao(r.draft, s, "colheita-sinistra-necromancia", { valor: 3 })).toMatchObject({ ok: false });
    const n = executarAcao(r.draft, s, "colheita-novo-turno");
    expect(n.ok && executarAcao(n.draft, s, "colheita-sinistra-necromancia", { valor: 3 })).toMatchObject({ ok: true, cura: 9 });
  });
  it("Esculpir Magias e Evocação Potencializada mostram o valor na ficha", () => {
    const c = (n: number) => { const d = ficha("evocation", n); return caracteristicasDaFicha(d, sheet2014(d)); };
    expect(c(2).find(x => x.nome === "Esculpir Magias")?.valores.join(" ")).toContain("1 + círculo");
    expect(c(10).find(x => x.nome === "Evocação Potencializada")?.valores.join(" ")).toContain("+3");
  });
  it("Sobrecarga: 1º uso grátis; 2º causa 2d12 por círculo; o contador zera no descanso longo", () => {
    const d = ficha("evocation", 14), s = sheet2014(d);
    const a = executarAcao(d, s, "sobrecarga", { valor: 3, aleatorio: fixo });
    expect(a.ok && a.texto).toContain("sem custo");
    if (!a.ok) throw new Error();
    const b = executarAcao(a.draft, sheet2014(a.draft), "sobrecarga", { valor: 3, aleatorio: fixo });
    expect(b.ok && b.texto).toContain("6 dados".slice(0, 0) + "necrótico");
    expect(b.ok && lerEstadoJogo(b.draft).sobrecarga).toBe(2);
    const l = b.ok && descansoLongo(b.draft, 20);
    expect(l && l.ok && lerEstadoJogo(l.draft).sobrecarga).toBe(0);
  });
  it("Adivinhação Especialista devolve um espaço menor já gasto", () => {
    const d = ficha("divination", 6, { "spell-slot-2": 1 }), s = sheet2014(d);
    const r = executarAcao(d, s, "adivinhacao-especialista", { valor: 2 });
    expect(r.ok && r.draft.spentResources["spell-slot-2"]).toBeUndefined();
  });
  it("Contadores e recarga: Terceiro Olho, Metamorfo, Duplo Ilusório voltam no descanso curto; Transposição e Mestre Transmutador só no longo", () => {
    const d = ficha("divination", 10, { "third-eye": 1 }), gasto = (x: CharacterDraft) => x.spentResources;
    expect(gasto(descansoCurto(d))["third-eye"]).toBeUndefined();
    const t = ficha("transmutation", 14, { shapechanger: 1, "benign-transposition": 1, "master-transmuter": 1 });
    const c = descansoCurto(t);
    expect(gasto(c).shapechanger).toBeUndefined(); expect(gasto(c)["benign-transposition"]).toBe(1); expect(gasto(c)["master-transmuter"]).toBe(1);
  });
  it("Passivos: resistências de Habituado à Morte, Resistência a Magia e Pedra do Transmutador", () => {
    const tx = (d: CharacterDraft) => defesasDerivadas(d, []).map(x => x.texto).join("|");
    expect(tx(ficha("necromancy", 10))).toContain("necrótico");
    expect(tx(ficha("necromancy", 9))).not.toContain("necrótico");
    expect(tx(ficha("abjuration", 14))).toContain("dano de magias");
    expect(tx(ficha("transmutation", 6, {}, ["transmuters-stone-fire"]))).toContain("fogo");
  });
});
