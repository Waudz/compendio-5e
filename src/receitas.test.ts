import { describe, expect, it } from "vitest";
import { conferirIngredientes, lerReceitas, montarReceita, podeFabricar, vezesPossiveis, type Receita } from "./receitas";

const item = (itemId: string, nome: string, quantidade = 1) => ({ itemId, nome, quantidade });
const tocha: Receita = { id: "r1", nome: "Tocha dupla", produto: item("torch", "Tocha", 2), ingredientes: [item("rope-hempen", "Corda", 2), item("ingrediente-cera-de-abelha", "Cera de abelha", 1)] };

describe("receitas", () => {
  it("lê o JSON do servidor descartando o que é inválido", () => {
    const lidas = lerReceitas({ receitas: { r1: tocha, r2: { nome: "", produto: item("a", "A"), ingredientes: [item("b", "B")] }, r3: { nome: "Sem produto", ingredientes: [item("b", "B")] },
      r4: { nome: "Mascarado", produto: item("a", "A"), ingredientes: [item("unid-xyz", "?")] }, "ruim chave": tocha, r5: { nome: "Dupla", produto: item("a", "A"), ingredientes: [item("b", "B"), item("b", "B", 5)], cd: 99 } } });
    expect(Object.keys(lidas).sort()).toEqual(["r1", "r5"]);
    expect(lidas.r5.ingredientes).toHaveLength(1);
    expect(lidas.r5.cd).toBeUndefined();
    expect(lerReceitas(null)).toEqual({}); expect(lerReceitas([1, 2])).toEqual({}); expect(lerReceitas("x")).toEqual({});
  });
  it("confere ingredientes: soma linhas, ignora equipado e item de outro tipo", () => {
    const inv = [{ itemId: "rope-hempen", quantity: 1 }, { itemId: "rope-hempen", quantity: 2 }, { itemId: "ingrediente-cera-de-abelha", quantity: 1, equipped: true }, { itemId: "torch", quantity: 9 }];
    const c = conferirIngredientes(tocha, inv);
    expect(c.map(x => [x.tem, x.precisa])).toEqual([[3, 2], [0, 1]]);
    expect(podeFabricar(c)).toBe(false);
    expect(podeFabricar(conferirIngredientes(tocha, [...inv.slice(0, 2), { itemId: "ingrediente-cera-de-abelha", quantity: 4 }]))).toBe(true);
    expect(vezesPossiveis(conferirIngredientes(tocha, [{ itemId: "rope-hempen", quantity: 7 }, { itemId: "ingrediente-cera-de-abelha", quantity: 2 }]))).toBe(2);
    expect(podeFabricar([])).toBe(false);
  });
  it("valida o formulário com mensagens claras", () => {
    const base = { nome: "Tocha", produto: item("torch", "Tocha"), ingredientes: [item("rope-hempen", "Corda")] };
    expect(montarReceita("x", { ...base, nome: " " })).toMatchObject({ ok: false, erro: "Dê um nome à receita." });
    expect(montarReceita("x", { ...base, produto: undefined })).toMatchObject({ ok: false });
    expect(montarReceita("x", { ...base, ingredientes: [] })).toMatchObject({ ok: false });
    expect(montarReceita("x", { ...base, ingredientes: [item("torch", "Tocha")] })).toMatchObject({ ok: false });
    expect(montarReceita("x", { ...base, cd: "41" })).toMatchObject({ ok: false, erro: "A CD vai de 1 a 40." });
    const ok = montarReceita("x", { ...base, cd: "12", pericia: "Medicina", nota: " ferver " });
    expect(ok).toMatchObject({ ok: true, receita: { id: "x", cd: 12, pericia: "Medicina", nota: "ferver" } });
  });
});
