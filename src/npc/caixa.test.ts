import { describe, expect, it } from "vitest";
import { bolsaDepois, comDesconto, emMoedas, movimentoDaBolsa, pagamentosDoPedido, pagarNaCampanha, parcelasEmCobre, subtotalDaLinha } from "./caixa";

const todas = ["cp", "sp", "ep", "gp", "pp"] as const;

describe("caixa do comércio", () => {
  it("escreve valores em ouro, prata e cobre", () => {
    expect(emMoedas(268, todas)).toEqual([{ v: 2, u: "gp" }, { v: 6, u: "sp" }, { v: 8, u: "cp" }]);
    expect(emMoedas(1500, todas)).toEqual([{ v: 15, u: "gp" }]);
    expect(emMoedas(30, ["sp", "gp"])).toEqual([{ v: 3, u: "sp" }]);
  });

  it("oferta grátis não entra no total e o desconto arredonda para a menor moeda", () => {
    expect(subtotalDaLinha({ destino: "a", quantidade: 3, preco: { v: 2, u: "sp" }, gratis: true })).toBe(0);
    expect(comDesconto(500, 12.5, todas)).toBe(438);
    expect(comDesconto(500, 12.5, ["sp", "gp"])).toBe(440);
    expect(comDesconto(500, 0, todas)).toBe(500);
  });

  it("cada um paga o que recebe, um paga por todos ou dividem igualmente", () => {
    const linhas = [
      { destino: "a", quantidade: 2, preco: { v: 1, u: "gp" as const } },
      { destino: "b", quantidade: 1, preco: { v: 1, u: "gp" as const } },
      { destino: "c", quantidade: 1, preco: { v: 5, u: "gp" as const }, gratis: true },
    ];
    expect(parcelasEmCobre(linhas, 300, "recebe", [], todas)).toEqual([{ pagador: "a", cobre: 200 }, { pagador: "b", cobre: 100 }]);
    expect(parcelasEmCobre(linhas, 300, "um", ["c"], todas)).toEqual([{ pagador: "c", cobre: 300 }]);
    expect(parcelasEmCobre(linhas, 14000, "igual", ["a", "b", "c", "d", "e", "f", "g"], todas).every(p => p.cobre === 2000)).toBe(true);
    expect(parcelasEmCobre(linhas, 100, "igual", ["a", "b", "c"], todas).map(p => p.cobre)).toEqual([34, 33, 33]);
  });

  it("paga 1 PC só com ouro e devolve o troco, como o servidor (0067)", () => {
    // com electro ativo o troco usa electro, igual ao servidor
    expect(pagarNaCampanha({ gp: 1 }, 1, "cp", todas)).toEqual({ gp: 0, ep: 1, sp: 4, cp: 9 });
    expect(pagarNaCampanha({ gp: 1 }, 1, "cp", ["cp", "sp", "gp"])).toEqual({ gp: 0, sp: 9, cp: 9 });
    expect(pagarNaCampanha({ pp: 2 }, 5, "sp", ["cp", "sp", "gp", "pp"])).toEqual({ pp: 1, gp: 9, sp: 5 });
    expect(pagarNaCampanha({ cp: 15 }, 1, "gp", todas)).toBeUndefined();
    // 0073: troco em ouro, prata e cobre; electro e platina só sem outra saída
    expect(pagarNaCampanha({ gp: 50 }, 5, "sp", todas, true)).toEqual({ gp: 49, sp: 5 });
    expect(pagarNaCampanha({ pp: 1 }, 1, "cp", todas, true)).toEqual({ pp: 0, gp: 9, sp: 9, cp: 9 });
    expect(pagarNaCampanha({ pp: 1 }, 1, "ep", ["ep", "pp"], true)).toEqual({ pp: 0, ep: 19 });
    // moedas fora da campanha ficam intocadas
    expect(pagarNaCampanha({ gp: 1, ep: 4 }, 3, "cp", ["cp", "sp", "gp"])).toEqual({ gp: 0, ep: 4, sp: 9, cp: 7 });
  });

  it("aplica as parcelas na ordem do servidor e mostra o que saiu e o troco", () => {
    const pagamentos = pagamentosDoPedido([{ pagador: "a", cobre: 268 }], todas);
    expect(pagamentos).toEqual([{ pagador: "a", valor: 2, moeda: "gp" }, { pagador: "a", valor: 6, moeda: "sp" }, { pagador: "a", valor: 8, moeda: "cp" }]);
    const depois = bolsaDepois({ gp: 50 }, pagamentos, todas)!;
    expect(depois).toEqual({ gp: 47, ep: 0, sp: 3, cp: 2 });
    expect(movimentoDaBolsa({ gp: 50 }, depois)).toEqual({ saiu: [{ v: 3, u: "gp" }], troco: [{ v: 3, u: "sp" }, { v: 2, u: "cp" }] });
  });
});
