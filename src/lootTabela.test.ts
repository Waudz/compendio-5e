import { describe, expect, it } from "vitest";
import { adicionarCriaturas, type Encontro } from "./combate";
import { comTesouroSorteado, lerTabelas, quantidadeValida, rolarQuantidade, sortearNosNovos, sortearTabela, TABELAS_PADRAO, tabelaDaCriatura } from "./lootTabela";

let n = 0; const id = () => `i${++n}`;
const fixo = (...v: number[]) => { let k = 0; return () => v[k++ % v.length]; };
describe("loot aleatório", () => {
  it("rola quantidade fixa e em dados", () => {
    expect(rolarQuantidade("3")).toBe(3);
    expect(rolarQuantidade("1d12", () => 0.999)).toBe(12);
    expect(rolarQuantidade("2d4+1", () => 0)).toBe(3);
    expect(rolarQuantidade("lixo")).toBe(0);
    expect(quantidadeValida("1d1")).toBe(false); expect(quantidadeValida("1d6")).toBe(true);
  });
  it("respeita a chance: 1% só sai com sorteio abaixo de 1", () => {
    const g = TABELAS_PADRAO.goblin;
    expect(sortearTabela(g, id, () => 0.5).map(i => i.nome)).not.toContain("Dente de ouro");
    expect(sortearTabela(g, id, () => 0).map(i => i.nome)).toContain("Dente de ouro");
  });
  it("aranha: materiais com CD de colheita; moeda sem CD", () => {
    const a = sortearTabela(tabelaDaCriatura("giant-spider", {}), id, () => 0);
    expect(a).toHaveLength(4); expect(a.every(i => i.cd === 12)).toBe(true);
    expect(sortearTabela(TABELAS_PADRAO.goblin, id, () => 0).find(i => i.moeda)?.cd).toBeUndefined();
  });
  it("aranha: a perícia do teste vai junto da CD para o tesouro", () => {
    const a = sortearTabela(tabelaDaCriatura("giant-spider", {}), id, () => 0);
    expect(a[0]).toMatchObject({ cd: 12, teste: "Medicina" });
    expect(lerTabelas({ tabelas: { x: [{ nome: "B", chance: 50, quantidade: "1", cd: 10, teste: "Natureza" }, { nome: "C", chance: 50, quantidade: "1", teste: "Natureza" }] } }).x.map(l => l.teste)).toEqual(["Natureza", undefined]);
  });
  it("lê tabelas inválidas sem quebrar", () => {
    expect(lerTabelas({ tabelas: { x: [{ nome: "A", chance: 0, quantidade: "1" }, { nome: "B", chance: 50, quantidade: "1d6", cd: 99 }] } })).toEqual({ x: [{ id: "B", nome: "B", chance: 50, quantidade: "1d6" }] });
    expect(lerTabelas(null)).toEqual({});
  });
  it("cada criatura nova ganha o seu próprio sorteio e o teste de obtenção", () => {
    const vazio: Encontro = { id: "e", nome: "E", participantes: [] } as unknown as Encontro;
    const depois = adicionarCriaturas(vazio, { nome: "Aranha gigante", ref: { tipo: "monstro", id: "giant-spider" } as never }, 2);
    const r = sortearNosNovos(depois, vazio, TABELAS_PADRAO["giant-spider"], id, fixo(0, 0.5, 0, 0.9));
    expect(r.participantes).toHaveLength(2);
    expect(r.participantes.every(p => p.loot?.length === 4 && p.obtencao)).toBe(true);
    const outra = comTesouroSorteado(r.participantes[0], TABELAS_PADRAO.goblin, id, () => 0.999);
    expect(outra.loot?.map(i => i.nome)).not.toContain("Dente de ouro"); expect(outra.loot).toHaveLength(4);
  });
});
