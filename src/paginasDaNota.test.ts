import { describe, expect, it } from "vitest";
import { juntarPaginas, mover, paginasDaNota } from "./paginasDaNota";
const b = (t: string) => ({ type: "paragraph", content: [{ type: "text", text: t, styles: {} }] });
describe("páginas da anotação", () => {
  it("anotação antiga vira uma página só, sem perder texto", () => {
    const p = paginasDaNota([b("a"), b("b")], {});
    expect(p).toHaveLength(1); expect(p[0].blocos).toHaveLength(2);
    expect(juntarPaginas(p, { x: 1 }).meta).toEqual({ x: 1 });
  });
  it("guarda e restaura várias páginas, mantendo outros campos do meta", () => {
    const { content, meta } = juntarPaginas([{ id: "a", titulo: "Resumo", blocos: [b("1")] }, { id: "b", titulo: "", blocos: [b("2"), b("3")] }], { x: 1 });
    expect(content).toHaveLength(3); expect(meta.x).toBe(1);
    const p = paginasDaNota(content, meta);
    expect(p.map(x => [x.id, x.titulo, x.blocos.length])).toEqual([["a", "Resumo", 1], ["b", "", 2]]);
  });
  it("divisão que não bate com o texto cai numa página só", () => {
    expect(paginasDaNota([b("a")], { paginas: [{ id: "a", titulo: "", n: 5 }] })).toHaveLength(1);
  });
  it("move páginas", () => { expect(mover([1, 2, 3], 0, 2)).toEqual([2, 3, 1]); });
});
