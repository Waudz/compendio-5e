import { describe, expect, it } from "vitest";
import { avisosDeDano, cdDeConcentracao, danoExcedente, morteInstantanea } from "./regrasDeDano";

describe("consequências do dano (2014)", () => {
  it("CD de concentração: 10 ou metade do dano, o que for maior", () => {
    expect([1, 10, 20, 21, 22, 50].map(cdDeConcentracao)).toEqual([10, 10, 10, 10, 11, 25]);
  });
  it("o dano excedente desconta os PV temporários e os PV atuais", () => {
    expect(danoExcedente(10, 0, 25)).toBe(15); expect(danoExcedente(10, 5, 25)).toBe(10); expect(danoExcedente(10, 0, 5)).toBe(0);
  });
  it("morte instantânea só quando o excedente alcança o máximo de PV", () => {
    expect(morteInstantanea(10, 0, 20, 29)).toBe(false); expect(morteInstantanea(10, 0, 20, 30)).toBe(true); expect(morteInstantanea(10, 4, 20, 34)).toBe(true);
  });
  it("avisos: 0 PV, dano com 0 PV, morte instantânea e lembrete de concentração", () => {
    expect(avisosDeDano(10, 0, 20, 12)).toEqual(["Chegou a 0 PV: inconsciente, com salvaguardas contra a morte."]);
    expect(avisosDeDano(10, 0, 20, 12, "Bênção")).toEqual(["Chegou a 0 PV: inconsciente, com salvaguardas contra a morte.", "Concentração em Bênção encerrada (0 PV)."]);
    expect(avisosDeDano(0, 0, 20, 4)[0]).toMatch(/0 PV: uma falha/);
    expect(avisosDeDano(10, 0, 20, 30)[0]).toMatch(/morte instantânea/);
    expect(avisosDeDano(10, 0, 20, 4)).toEqual([]);
    expect(avisosDeDano(10, 30, 40, 24, "Bênção")).toEqual(["Concentração em Bênção: teste de Constituição CD 12."]);   // o absorvido pelos temporários conta
    expect(avisosDeDano(10, 0, 20, 0)).toEqual([]);
  });
});
