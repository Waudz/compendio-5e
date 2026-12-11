import { expect, it } from "vitest";
import { sheet2014 } from "../criador/regras-2014";
import type { CharacterDraft } from "../rules/character-domain";
import { caracteristicasDaFicha } from "./regrasFicha";

const ficha = (classId: string, raceId: string, level: number) => ({ id: "t", name: "T", ruleset: "5e-2014", catalogueVersion: "character-srd-2014-v2", baseAbilities: { str: 14, dex: 14, con: 14, int: 14, wis: 14, cha: 14 }, raceId, backgroundId: "acolyte", classId, level, decisions: [], inventory: [], currentHp: 1, temporaryHp: 0, spentResources: {} }) as unknown as CharacterDraft;

it("monge e elfo da floresta: cada habilidade tem tipo de uso e resumo próprio; escolhas de progressão ficam fora", () => {
  const d = ficha("monk", "wood-elf", 6), c = caracteristicasDaFicha(d, sheet2014(d));
  const tipo = (nome: string) => c.find(x => x.nome === nome)?.acao;
  expect([tipo("Rajada de Golpes"), tipo("Defesa Paciente"), tipo("Passo do Vento")]).toEqual(["bonus", "bonus", "bonus"]);
  expect([tipo("Queda Lenta"), tipo("Defletir Projéteis")]).toEqual(["reacao", "reacao"]);
  expect([tipo("Movimento sem Armadura"), tipo("Pés Ligeiros"), tipo("Treinamento Élfico com Armas")]).toEqual(["passiva", "passiva", "passiva"]);
  expect(tipo("Máscara da Natureza")).toBe("especial");
  expect(new Set(["Rajada de Golpes", "Defesa Paciente", "Passo do Vento"].map(n => c.find(x => x.nome === n)!.resumo)).size).toBe(3);
  expect(c.map(x => x.nome).filter(n => /Incremento no Valor|Tradição Monástica$/.test(n))).toEqual([]);
  expect(c.every(x => x.acao && !/^(A partir do|No) \d+º nível/.test(x.resumo))).toBe(true);
});
