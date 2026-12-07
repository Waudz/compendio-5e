import { describe, expect, it } from "vitest";
import type { CharacterDraft } from "../rules/character-domain";
import { sheet2014 } from "../criador/regras-2014";
import { acoesDeClasse, executarAcao } from "./acoesDeClasse";
import { lerEstadoJogo } from "./estadoJogo";

const paladino: CharacterDraft = { id: "p", name: "P", ruleset: "5e-2014", catalogueVersion: "character-srd-2014-v2", baseAbilities: { str: 15, dex: 10, con: 12, int: 8, wis: 10, cha: 14 },
  raceId: "half-elf", backgroundId: "folk-hero", classId: "paladin", level: 5, decisions: [{ id: "subclass", optionIds: ["devotion"] }], inventory: [{ id: "espada", itemId: "longsword", quantity: 1, equipped: true, origin: "acquired" }], currentHp: 30, temporaryHp: 0, spentResources: {} };

describe("Juramento de Devoção", () => {
  it("Arma Sagrada e Expulsar o Profano gastam o mesmo uso; a arma fica ativa até ser encerrada", () => {
    const antes = acoesDeClasse(paladino, sheet2014(paladino)).map(a => a.id);
    expect(antes).toEqual(expect.arrayContaining(["arma-sagrada", "expulsar-o-profano"]));
    expect(executarAcao(paladino, sheet2014(paladino), "arma-sagrada", { armaId: "ausente" }).ok).toBe(false);
    const r = executarAcao(paladino, sheet2014(paladino), "arma-sagrada", { armaId: "espada" });
    if (!r.ok) throw new Error(r.motivo);
    expect(lerEstadoJogo(r.draft)).toMatchObject({ armaSagrada: true, armaSagradaItem: "espada" });
    expect(executarAcao(r.draft, sheet2014(r.draft), "expulsar-o-profano").ok).toBe(false);
    const fim = executarAcao(r.draft, sheet2014(r.draft), "encerrar-arma-sagrada");
    expect(fim.ok && lerEstadoJogo(fim.draft).armaSagrada).toBe(false);
  });
});
