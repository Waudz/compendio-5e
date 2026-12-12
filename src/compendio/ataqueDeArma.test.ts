import { describe, expect, it } from "vitest";
import { itensDoCatalogo } from "../catalogue/srd-2014-items";
import { lerAtaque } from "../dnd/rolagens";
import { ataqueDaArma, mediaDaFormula, proficienciaPorND, textoDoAtaque } from "./ataqueDeArma";

const guarda = { atributos: { str: 13, dex: 12, con: 12, int: 10, wis: 11, cha: 10 }, nd: 0.125 };
const arma = (id: string) => itensDoCatalogo().find(i => i.id === id)!;

describe("ataque a partir de uma arma do catálogo", () => {
  it("Guarda com Adaga: usa Força/Destreza e a proficiência da criatura, e as rolagens leem o resultado", () => {
    const a = ataqueDaArma(arma("dagger"), guarda)!;
    expect(a.n).toBe("Adaga");
    expect(a.t).toContain("Ataque Corpo a Corpo ou à Distância com Arma: +3 para atingir, alcance 1,5 m ou distância 6/18 m, um alvo.");
    expect(a.t).toContain("Acerto: 3 (1d4 + 1) de dano perfurante.");
    expect(lerAtaque(a.t)).toEqual({ bonus: 3, dano: [{ parcelas: [{ formula: "1d4+1", tipo: "perfurante" }] }] });
  });
  it("arma à distância usa Destreza; versátil mostra o dano com duas mãos; ND maior sobe a proficiência", () => {
    const arco = ataqueDaArma(arma("longbow"), { atributos: { ...guarda.atributos, dex: 16 }, nd: 5 })!;
    expect(arco.t).toContain("Ataque à Distância com Arma: +6 para atingir, distância 45/180 m, um alvo.");
    const lanca = ataqueDaArma(arma("spear"), guarda)!;
    expect(lanca.t).toContain("se usada com duas mãos");
    expect(lerAtaque(lanca.t)!.dano).toHaveLength(2);
    expect([0, 4, 5, 8, 9, 29].map(proficienciaPorND)).toEqual([2, 2, 3, 3, 4, 9]);
  });
  it("campos manuais geram o mesmo formato; fórmula inválida não quebra", () => {
    const t = textoDoAtaque({ tipo: "corpo", bonus: -1, alcance: "3 m", dano: "2d6", tipoDeDano: "cortante", descricao: "O alvo cai." });
    expect(t).toBe("Ataque Corpo a Corpo com Arma: -1 para atingir, alcance 3 m, um alvo. Acerto: 7 (2d6) de dano cortante. O alvo cai.");
    expect(mediaDaFormula("abc")).toBeNull(); expect(mediaDaFormula("1d6+1")).toBe(4);
    expect(textoDoAtaque({ tipo: "distancia", bonus: 2, alcance: "", dano: "", tipoDeDano: "" })).toBe("Ataque à Distância com Arma: +2 para atingir, um alvo.");
  });
});

import { lerCamposDoAtaque, textoDoAtaque as texto2 } from './ataqueDeArma';
describe('ler os campos de um ataque escrito', () => {
  it('é o inverso do texto gerado e preserva o texto original', () => {
    const c = { tipo: 'corpo' as const, bonus: 3, alcance: '1,5 m', dano: '1d4 + 1', tipoDeDano: 'perfurante', descricao: 'O alvo fica caído.' };
    expect(lerCamposDoAtaque(texto2(c))).toEqual(c);
    const lanca = 'Ataque Corpo a Corpo ou à Distância com Arma: +3 para atingir, alcance 1,5 m ou distância 6/18 m, um alvo. Acerto: 4 (1d6 + 1) de dano perfurante.';
    expect(lerCamposDoAtaque(lanca)).toMatchObject({ tipo: 'ambos', bonus: 3, alcance: '1,5 m ou distância 6/18 m', dano: '1d6 + 1', tipoDeDano: 'perfurante' });
    const duas = 'Ataque Corpo a Corpo com Arma: +4 para atingir, alcance 1,5 m, um alvo. Acerto: 5 (1d6 + 2) de dano cortante, ou 6 (1d8 + 2) de dano cortante se usada com duas mãos.';
    expect(texto2(lerCamposDoAtaque(duas)!)).toBe(duas);
  });
  it('o que foge do formato fica em texto livre (nulo)', () => {
    expect(lerCamposDoAtaque('Ataque Corpo a Corpo com Arma: +5 para atingir, alcance 3 m, um alvo ou criatura. Acerto: 10 (2d6 + 3) de dano.')).toBeNull();
    expect(lerCamposDoAtaque('O guarda sopra o apito.')).toBeNull();
  });
});
