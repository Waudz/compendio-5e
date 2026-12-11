// Catálogo de subclasses de 2014: completude, concessão por nível, escolhas obrigatórias, conjuradores de um terço e subclasses próprias.
import { describe, expect, it } from "vitest";
import type { CharacterDraft } from "../rules/character-domain";
import { caracteristicasDaFicha } from "../ficha/regrasFicha";
import dados from "./data/character-2014.json";
import { choices2014, decide2014, features2014, label2014, proficiency2014, sheet2014, spellSlots2014, subclassesDisponiveis2014, subclassFeatureIds2014, VERSION_2014 } from "./regras-2014";
import { SUBCLASSES_EXTRA } from "./subclasses-extra";
import { comparar, prepararSubida } from "./subidaDeNivel";

const base: CharacterDraft = { id: "s", name: "Mira", ruleset: "5e-2014", catalogueVersion: VERSION_2014, baseAbilities: { str: 15, dex: 14, con: 14, int: 14, wis: 14, cha: 14 },
  raceId: "hill-dwarf", backgroundId: "acolyte", classId: "fighter", level: 1, decisions: [], inventory: [], currentHp: 0, temporaryHp: 0, spentResources: {} };
const ate = (nivel: number, d: CharacterDraft = base) => { while (d.level < nivel) d = prepararSubida(d, null, d.classId); return d; };
const com = (sub: string, nivel: number, classId = "fighter") => decide2014(ate(nivel, { ...base, classId }), "subclass", [sub]);

describe("catálogo de subclasses 2014", () => {
  it("traz as 40 do Livro do Jogador, por classe", () => {
    const contagem = Object.fromEntries(["barbarian", "bard", "cleric", "druid", "fighter", "monk", "paladin", "ranger", "rogue", "sorcerer", "warlock", "wizard"]
      .map(c => [c, subclassesDisponiveis2014(base, c).length]));
    expect(contagem).toEqual({ barbarian: 2, bard: 2, cleric: 7, druid: 2, fighter: 3, monk: 3, paladin: 3, ranger: 2, rogue: 3, sorcerer: 2, warlock: 3, wizard: 8 });
  });

  it("toda característica e toda opção de escolha existe, com nome e descrição", () => {
    const ids = new Map((dados.features as { id: string; nome?: string; descricao?: string; effects: { type: string; from?: string[] }[] }[]).map(f => [f.id, f]));
    for (const s of SUBCLASSES_EXTRA) for (const [id] of s.habilidades) {
      const f = ids.get("srd51:feature/" + id)!;
      expect(f.descricao, id).toBeTruthy();
      for (const e of f.effects.filter(e => e.type === "choice")) for (const o of e.from!) expect(ids.get(o)?.nome, o).toBeTruthy();
    }
    expect(new Set([...ids.keys()]).size).toBe(dados.features.length);   // nenhum identificador repetido
  });

  it("Mestre de Batalha: manobras obrigatórias, dados de superioridade e novas escolhas sem duplicar", () => {
    let d = com("battle-master", 3);
    const manobras = () => choices2014(d).filter(c => c.id.includes(":manobras"));
    expect(manobras().map(c => c.count)).toEqual([3]);
    expect(sheet2014(d).resources["superiority-dice"]?.maximum).toBe(4);
    d = decide2014(d, manobras()[0]!.id, ["srd51:feature/maneuver-parry", "srd51:feature/maneuver-riposte", "srd51:feature/maneuver-rally"]);
    const sete = ate(7, d);
    expect(sheet2014(sete).resources["superiority-dice"]?.maximum).toBe(5);
    expect(choices2014(sete).filter(c => c.id.includes(":manobras")).map(c => c.count)).toEqual([3, 2]);
    const f = features2014(sete).map(x => x.id);
    expect(f).toContain("srd51:feature/maneuver-parry");
    expect(new Set(f).size).toBe(f.length);
    expect(comparar(d, sete).novasCaracteristicas).not.toContain("srd51:feature/combat-superiority");
    const ferramenta = choices2014(d).find(c => c.id.includes(":ferramenta"))!;
    expect(proficiency2014(decide2014(d, ferramenta.id, ["srd51:feature/student-of-war-smiths-tools"])).join(" ")).toContain("smiths-tools");
  });

  it("Cavaleiro Místico conjura como um terço; Campeão continua sem magia", () => {
    const d = com("eldritch-knight", 3);
    expect(spellSlots2014(d)).toEqual([2]);
    const escolhas = Object.fromEntries(choices2014(d).map(c => [c.id, c]));
    expect(escolhas.cantrips?.count).toBe(2);
    expect(escolhas["spells-known"]?.count).toBe(3);
    expect(escolhas["spells-known"]?.options.map(o => o.id)).toContain("shield");
    expect(spellSlots2014(ate(7, d))).toEqual([4, 2]);
    const campeao = com("champion", 7);
    expect(spellSlots2014(campeao)).toEqual([]);
    expect(subclassFeatureIds2014(campeao)).toContain("srd51:feature/improved-critical");
    expect(choices2014(campeao).some(c => c.id === "cantrips")).toBe(false);
  });

  it("na multiclasse, o um terço soma aos outros conjuradores", () => {
    let d = com("eldritch-knight", 3);
    for (let i = 0; i < 2; i++) d = prepararSubida(d, null, "wizard");   // 3/3 + 2 = conjurador de 3º
    expect(spellSlots2014(d)).toEqual([4, 2]);
  });

  it("subclasse própria: aparece só para quem a cadastrou e concede por nível", () => {
    const propria = { id: "propria-abc12345", classe: "fighter", nome: "Cavaleiro das Brasas", descricao: "Da mesa.",
      habilidades: [{ nivel: 3, nome: "Lâmina Quente", descricao: "A lâmina esquenta." }, { nivel: 7, nome: "Fôlego de Cinzas", descricao: "Solta cinzas." }] };
    const d = decide2014({ ...ate(3), subclassesProprias: [propria] }, "subclass", [propria.id]);
    expect(subclassesDisponiveis2014(d, "fighter").map(s => s.id.split("/").pop())).toContain(propria.id);
    expect(subclassesDisponiveis2014(base, "fighter")).toHaveLength(3);
    expect(label2014(propria.id)).toBe("Cavaleiro das Brasas");
    expect(features2014(d).map(f => f.nome)).toContain("Lâmina Quente");
    expect(features2014(d).map(f => f.nome)).not.toContain("Fôlego de Cinzas");
    const sete = ate(7, JSON.parse(JSON.stringify(d)) as CharacterDraft);
    expect(features2014(sete).map(f => f.nome)).toContain("Fôlego de Cinzas");
  });
});

describe("ficha com subclasse nova", () => {
  it("mostra as escolhas como habilidades e liga o recurso a elas", () => {
    let d = com("battle-master", 3);
    const manobras = choices2014(d).find(c => c.id.includes(":manobras"))!;
    d = decide2014(d, manobras.id, manobras.options.slice(0, 3).map(o => o.id));
    const cartoes = caracteristicasDaFicha(d, sheet2014(d)).filter(c => c.nome.startsWith("Superioridade em Combate:"));
    expect(cartoes).toHaveLength(3);
    expect(cartoes.flatMap(c => c.recursos)).toEqual(["superiority-dice"]);
  });
});
