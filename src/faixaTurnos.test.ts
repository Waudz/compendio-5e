import { describe, expect, it } from "vitest";
import { posicaoNoCarrossel } from "./FaixaTurnos";

describe("carrossel de turnos", () => {
  const faixa = (atual: number, total: number) => Array.from({ length: total }, (_, i) => posicaoNoCarrossel(i, atual, total));
  it("o ativo fica no centro e a ordem dá a volta, sem repetir ninguém", () => {
    expect(faixa(0, 5)).toEqual([0, 1, 2, -2, -1]);
    expect(faixa(4, 5)).toEqual([1, 2, -2, -1, 0]);
    expect(faixa(1, 4)).toEqual([-1, 0, 1, 2]);
    expect(faixa(0, 2)).toEqual([0, 1]);
    expect(faixa(0, 1)).toEqual([0]);
    expect(new Set(faixa(3, 9)).size).toBe(9);
  });
});
