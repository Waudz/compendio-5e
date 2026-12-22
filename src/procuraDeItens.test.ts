import { describe, expect, it } from "vitest";
import { agruparAchados, criaturasQueSoltam, lerAchados, textoDaQuantidade } from "./procuraDeItens";

describe("procura de itens", () => {
  it("lê a resposta do servidor sem quebrar com lixo", () => {
    const a = lerAchados([{ tipo: "comercio", id: "1", nome: "Empório", quantidade: 10, local: "Daggerford", preco: { v: 1, u: "cp" } }, { tipo: "outro", id: "2" }, null, { tipo: "npc", id: "3", quantidade: "x" }, { tipo: "personagem" }]);
    expect(a.map(x => [x.tipo, x.nome, x.quantidade])).toEqual([["comercio", "Empório", 10], ["npc", "Sem nome", 0]]);
    expect(lerAchados("x")).toEqual([]);
  });
  it("agrupa na ordem comércio, recipiente, NPC, personagem e esconde grupos vazios", () => {
    const g = agruparAchados(lerAchados([{ tipo: "personagem", id: "p", nome: "Ana", quantidade: 1 }, { tipo: "comercio", id: "c", nome: "Loja B", quantidade: 1 }, { tipo: "comercio", id: "d", nome: "Loja A", quantidade: 2 }]));
    expect(g.map(x => x.titulo)).toEqual(["À venda", "Com personagens"]);
    expect(g[0].itens.map(i => i.nome)).toEqual(["Loja A", "Loja B"]);
  });
  it("acha criaturas que soltam o item por id ou pelo nome, ignora moedas e ordena pela chance", () => {
    const tabelas = { aranha: [{ id: "1", nome: "Seda", itemId: "silk", chance: 30, quantidade: "1d4" }], goblin: [{ id: "2", nome: "Seda de aranha", chance: 80, quantidade: "1" }, { id: "3", nome: "Ouro", moeda: "gp" as const, chance: 100, quantidade: "2" }], lobo: [{ id: "4", nome: "Pele", itemId: "pelt", chance: 90, quantidade: "1" }] };
    const f = criaturasQueSoltam(tabelas, "silk", new Map([["aranha", "Aranha gigante"], ["goblin", "Goblin"]]), n => (n === "Seda de aranha" ? "silk" : undefined));
    expect(f.map(x => [x.nome, x.chance])).toEqual([["Goblin", 80], ["Aranha gigante", 30]]);
  });
  it("diz 'Ilimitado' e 'Sem estoque' em vez de dar a entender que está à venda", () => {
    expect(textoDaQuantidade({ tipo: "comercio", quantidade: 0, ilimitado: true })).toBe("Ilimitado");
    expect(textoDaQuantidade({ tipo: "comercio", quantidade: 0 })).toBe("Sem estoque");
    expect(textoDaQuantidade({ tipo: "recipiente", quantidade: 0 })).toBe("0 unidades");
    expect(textoDaQuantidade({ tipo: "comercio", quantidade: 1 })).toBe("1 unidade");
    expect(textoDaQuantidade({ tipo: "comercio", quantidade: 1500 })).toBe("1.500 unidades");
    expect(lerAchados([{ tipo: "comercio", id: "c", ilimitado: true, quantidade: 0 }])[0].ilimitado).toBe(true);
  });
});
