// Danos alternativos não se somam; "mais" soma à opção; todos os ataques do catálogo são lidos.
import { describe, expect, it } from "vitest";
import monstros from "../catalogue/sistemas/dnd5e-2014/data/monstros.json";
import { lerAtaque, rolarAcerto, rolarDano } from "./rolagens";

const maximo = () => 0.999, minimo = () => 0;
describe("rolagens", () => {
  it("uma ou duas mãos são alternativas, e o fogo vale para as duas", () => {
    const a = lerAtaque("Ataque Corpo a Corpo com Arma: +5 para atingir, alcance 1,5 m, um alvo. Acerto: 7 (1d8 + 3) de dano contundente, ou 8 (1d10 + 3) de dano contundente se usada com duas mãos para fazer um ataque corpo a corpo, mais 3 (1d6) de dano de fogo.")!;
    expect(a.bonus).toBe(5);
    expect(a.dano.map(o => o.parcelas.map(p => p.formula))).toEqual([["1d8+3", "1d6"], ["1d10+3", "1d6"]]);
    expect(rolarDano(a.dano[0], false, maximo).total).toBe(11 + 6);
    expect(rolarDano(a.dano[1], false, maximo).total).toBe(13 + 6);
  });
  it("crítico dobra os dados e não o modificador; dano posterior de salvaguarda fica de fora", () => {
    const a = lerAtaque("Ataque Corpo a Corpo com Arma: +2 para atingir, alcance 1,5 m. Acerto: 4 (1d6 + 1) de dano perfurante. O alvo faz uma salvaguarda ou sofre 10 (3d6) de dano de veneno.")!;
    expect(a.dano).toHaveLength(1);
    expect(a.dano[0].parcelas).toEqual([{ formula: "1d6+1", tipo: "perfurante" }]);
    expect(rolarDano(a.dano[0], true, maximo).total).toBe(13);
    expect(rolarAcerto(2, minimo)).toMatchObject({ total: 3, dados: [1] });
    expect(lerAtaque("O dragão exala fogo.")).toBeNull();
  });
  it("todo ataque do catálogo com 'Acerto:' e dado de dano tem ao menos uma opção de dano", () => {
    const acoes = (monstros as { itens: { id: string; acoes: { n: string; t: string }[] }[] }).itens.flatMap(m => m.acoes.map(a => ({ id: m.id, ...a })));
    const ataques = acoes.filter(a => /para atingir/.test(a.t) && /Acerto:[^.]*\d+d\d+[^.]*de dano/.test(a.t));
    expect(ataques.length).toBeGreaterThan(400);
    expect(ataques.filter(a => !lerAtaque(a.t)?.dano.length).map(a => `${a.id}: ${a.n}`)).toEqual([]);
  });
});

describe("rolarAcerto com vantagem e desvantagem", () => {
  const seq = (...v: number[]) => { let i = 0; return () => v[i++ % v.length]; };
  it("desvantagem fica com o menor, vantagem com o maior", () => {
    expect(rolarAcerto(3, seq(0.9, 0.1), "desvantagem").dados[0]).toBe(3);
    expect(rolarAcerto(3, seq(0.9, 0.1), "vantagem").dados[0]).toBe(19);
    expect(rolarAcerto(3, seq(0.9, 0.1)).dados[0]).toBe(19);
  });
});
