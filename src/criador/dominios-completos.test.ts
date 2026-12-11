import { describe, expect, it } from "vitest";
import type { CharacterDraft } from "../rules/character-domain";
import { choices2014, magiasSemprePreparadas2014, sheet2014 } from "./regras-2014";
import { DOMINIOS_EXTRA } from "./dominios-extra";
import { acoesDeClasse, executarAcao } from "../ficha/acoesDeClasse";

const clerigo = (dominio: string, level = 9) => ({ id: "t", name: "T", ruleset: "5e-2014", catalogueVersion: "character-srd-2014-v2", baseAbilities: { str: 12, dex: 10, con: 12, int: 10, wis: 16, cha: 10 }, raceId: "human", backgroundId: "acolyte", classId: "cleric", level, decisions: [{ id: "subclass", optionIds: [dominio] }], inventory: [], currentHp: 1, temporaryHp: 0, spentResources: {} }) as unknown as CharacterDraft;
const nomes = (d: CharacterDraft) => sheet2014(d).features.map(f => f.split("/").pop()!);

describe("domínios do Livro do Jogador", () => {
  it.each(DOMINIOS_EXTRA.map(d => [d.id, d] as const))("%s: só as próprias habilidades e as magias sempre preparadas", (id, dominio) => {
    const d = clerigo(id);
    for (const h of dominio.habilidades) expect(nomes(d).includes(h.id), h.id).toBe(h.nivel <= 9);
    for (const outro of DOMINIOS_EXTRA) if (outro.id !== id) for (const h of outro.habilidades) expect(nomes(d)).not.toContain(h.id);
    expect(magiasSemprePreparadas2014(d).map(m => m.id)).toEqual(expect.arrayContaining(Object.values(dominio.magias).flat()));
  });
  it("Conhecimento pede idiomas e perícias; Natureza pede truque de druida e perícia", () => {
    expect(choices2014(clerigo("knowledge", 1)).filter(c => c.id.includes("blessings")).map(c => [c.kind, c.count])).toEqual([["language", 2], ["skill", 2]]);
    const natureza = choices2014(clerigo("nature", 1)).filter(c => c.id.includes("acolyte-of-nature"));
    expect(natureza.map(c => c.kind)).toEqual(["spell", "skill"]);
    expect(natureza[0].options.length).toBeGreaterThan(0);
  });
  it("trocar de domínio recalcula só o que vem dele e mantém o resto", () => {
    const antes = { ...clerigo("war", 3), spentResources: { channelDivinityCharges: 1 } } as CharacterDraft;
    const depois = { ...antes, decisions: [{ id: "subclass", optionIds: ["light"] }] } as CharacterDraft;
    expect(nomes(depois)).not.toContain("war-priest");
    expect(nomes(depois)).toContain("warding-flare");
    expect(sheet2014(depois).resources.channelDivinityCharges.spent).toBe(1);
    expect(sheet2014(depois).resources["warding-flare"].maximum).toBe(3);
  });
  it("as opções de Canalizar Divindade gastam o mesmo recurso", () => {
    const d = clerigo("war", 6), sheet = sheet2014(d);
    const opcoes = acoesDeClasse(d, sheet).filter(a => a.id.startsWith("channel-divinity-"));
    expect(opcoes.map(a => a.recurso)).toEqual(["channelDivinityCharges", "channelDivinityCharges"]);
    const r = executarAcao(d, sheet, "channel-divinity-guided-strike");
    expect(r.ok && r.draft.spentResources.channelDivinityCharges).toBe(1);
  });
});
