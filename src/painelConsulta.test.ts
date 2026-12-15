import { describe, expect, it } from "vitest";
import { abrirNoHistorico, limitarLargura, LARGURA_MINIMA, PAINEL_VAZIO } from "./PainelConsulta";

const a = { kind: "npc", ref: "a" } as const, b = { kind: "npc", ref: "b" } as const, c = { kind: "item", ref: "c" } as const;

describe("histórico do painel de consulta", () => {
  it("empilha, não repete a página do topo e descarta o que estava à frente", () => {
    let h = abrirNoHistorico(PAINEL_VAZIO, a);
    h = abrirNoHistorico(h, b); expect(h.pos).toBe(1);
    h = abrirNoHistorico(h, b); expect(h.pilha).toHaveLength(2);
    h = { ...h, pos: 0 };            // Voltar
    h = abrirNoHistorico(h, c);      // nova consulta: b some
    expect(h.pilha.map(s => s.ref)).toEqual(["a", "c"]);
    expect(h.pos).toBe(1);
  });
  it("a largura respeita o mínimo do painel e deixa espaço para a área principal", () => {
    expect(limitarLargura(100, 1440)).toBe(LARGURA_MINIMA);
    expect(limitarLargura(5000, 1440)).toBe(1440 - 420);
    expect(limitarLargura(5000, 600)).toBe(LARGURA_MINIMA);
  });
});
