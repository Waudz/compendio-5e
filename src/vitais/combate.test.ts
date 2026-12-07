import { describe, expect, it } from "vitest";
import { combateVazio } from "../combate";
import type { CharacterDraft } from "../rules/character-domain";
import { comEstadoDasFichas } from "./combate";
import type { LinhaVital } from "./loja";

const estado = { ...combateVazio(), combatentes: [{ id: "c", nome: "Bruna", iniciativa: 10, lado: "aliado" as const, ref: { tipo: "personagem" as const, id: "p" } }] };
const linha = (exaustao: number): LinhaVital => ({ id: "p", versao: 1, revision: 1, pv: 20, temp: 0, condicoes: [], morte: { sucessos: 0, falhas: 0 }, draft: { play: { exaustao } } as unknown as CharacterDraft });
const vivo = (n: number) => comEstadoDasFichas(estado, () => linha(n), new Map([["p", 21]])).combatentes[0];

describe("exaustão na Iniciativa", () => {
  it("lê o nível da própria ficha e reduz o PV máximo a partir do 4", () => {
    expect(vivo(0)).toMatchObject({ pv: 20, pvMax: 21 });
    expect(vivo(0).exaustao).toBeUndefined();
    expect(vivo(3)).toMatchObject({ exaustao: 3, pvMax: 21 });
    expect(vivo(4)).toMatchObject({ exaustao: 4, pv: 10, pvMax: 10 });
  });
});
