import { describe, expect, it } from "vitest";
import { adicionarCriaturas, type Encontro } from "./combate";
import { comTesouroSorteado, lerTabelas, quantidadeValida, rolarQuantidade, sortearNosNovos, sortearTabela, tabelaDaCriatura, type LinhaDaTabela, type TabelasDeLoot } from "./lootTabela";
const L = (id: string, nome: string, chance: number, quantidade: string, extra: Partial<LinhaDaTabela> = {}): LinhaDaTabela => ({ id, nome, chance, quantidade, ...extra });
/** Tabelas de exemplo só para os testes (o app não traz nenhuma). */
const TABELAS_PADRAO: TabelasDeLoot = {
  goblin: [L("arco", "Arco curto", 100, "1", { itemId: "shortbow" }), L("flechas", "Flecha", 100, "1d12", { itemId: "arrow" }), L("cimitarra", "Cimitarra", 100, "1", { itemId: "scimitar" }),
    L("dente", "Dente de ouro", 1, "1"), L("pl", "Peças de platina", 100, "1d6", { moeda: "pp" })],
  "giant-spider": [L("glandula", "Glândula de veneno de aranha gigante", 100, "1", { cd: 12, teste: "Medicina" }), L("presa", "Presa de aranha gigante", 100, "2", { cd: 12, teste: "Sobrevivência" }),
    L("quitina", "Quitina de aranha gigante", 100, "1d4", { cd: 12, teste: "Sobrevivência" }), L("seda", "Seda de aranha gigante", 100, "1d6", { cd: 12, teste: "Sobrevivência" })],
};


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
    const a = sortearTabela(tabelaDaCriatura("giant-spider", TABELAS_PADRAO), id, () => 0);
    expect(a).toHaveLength(4); expect(a.every(i => i.cd === 12)).toBe(true);
    expect(sortearTabela(TABELAS_PADRAO.goblin, id, () => 0).find(i => i.moeda)?.cd).toBeUndefined();
  });
  it("aranha: a perícia do teste vai junto da CD para o tesouro", () => {
    const a = sortearTabela(tabelaDaCriatura("giant-spider", TABELAS_PADRAO), id, () => 0);
    expect(a[0]).toMatchObject({ cd: 12, teste: "Medicina" });
    expect(lerTabelas({ tabelas: { x: [{ nome: "B", chance: 50, quantidade: "1", cd: 10, teste: "Natureza" }, { nome: "C", chance: 50, quantidade: "1", teste: "Natureza" }] } }).x.map(l => l.teste)).toEqual(["Natureza", undefined]);
  });
  it("o teste da tabela vira a regra de obtenção da criatura", () => {
    const p = comTesouroSorteado({ id: "p", nome: "A", quantidade: 1 } as never, [{ id: "a", nome: "Presa", chance: 100, quantidade: "1", cd: 15, teste: "Natureza" }], id, () => 0);
    expect(p.obtencao).toMatchObject({ teste: "Natureza" });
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
