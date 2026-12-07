// Multiclasse integrada ao motor da ficha e à subida de nível (D&D 2014).
import { describe, expect, it } from "vitest";
import type { CharacterDraft } from "../rules/character-domain";
import { acoesDeClasse } from "../ficha/acoesDeClasse";
import { descansoCurto } from "../ficha/estadoJogo";
import { niveisPorClasse } from "./classes-do-personagem";
import { choices2014, decide2014, proficiency2014, rotuloDasClasses2014, sheet2014, spellSlots2014, statistics2014, VERSION_2014 } from "./regras-2014";
import { comparar, prepararSubida } from "./subidaDeNivel";

const base: CharacterDraft = { id: "m", name: "Mira", ruleset: "5e-2014", catalogueVersion: VERSION_2014, baseAbilities: { str: 15, dex: 14, con: 14, int: 14, wis: 14, cha: 14 },
  raceId: "hill-dwarf", backgroundId: "acolyte", classId: "fighter", level: 1, decisions: [], inventory: [], currentHp: 0, temporaryHp: 0, spentResources: {} };
const subir = (d: CharacterDraft, ...classes: string[]) => classes.reduce((x, c) => prepararSubida(x, null, c), d);

describe("multiclasse na ficha", () => {
  it("guerreiro 1 / mago 1: níveis, PV por dado de cada classe, proficiências sem salvaguardas novas e magia do mago", () => {
    const d = subir(base, "wizard");
    expect(d.level).toBe(2);
    expect(niveisPorClasse(d)).toEqual([{ classId: "fighter", level: 1 }, { classId: "wizard", level: 1 }]);
    expect(rotuloDasClasses2014(d)).toBe("Guerreiro 1 / Mago 1");
    // d10 + 2 (Con 16 do anão = +3) no 1º; d6 média 4 + 3 no 2º; +1 por nível do anão da colina
    expect(sheet2014(d).maxHp).toBe(10 + 3 + 4 + 3 + 2);
    expect(spellSlots2014(d)).toEqual(spellSlots2014({ ...base, classId: "wizard" }));
    const ids = choices2014(d).map(c => c.id);
    expect(ids).toContain("mc:wizard:cantrips");
    expect(ids).toContain("mc:wizard:spells-known");
    expect(proficiency2014(d)).not.toContain("save: int");
    expect(proficiency2014(d)).toContain("save: str");
    expect(statistics2014(d).spellDc).not.toBeNull();
    expect(comparar(base, d).dadosDeVida).toEqual([1, 2]);
  });
  it("clérigo 3 / bruxo 2: Magia de Pacto fica separada e volta no descanso curto", () => {
    let d = subir({ ...base, classId: "cleric" }, "cleric", "cleric", "warlock", "warlock");
    const s = sheet2014(d);
    expect(s.resources["spell-slot-1"].maximum).toBe(4);
    expect(s.resources["spell-slot-pacto-1"].maximum).toBe(2);
    d = { ...d, spentResources: { "spell-slot-1": 1, "spell-slot-pacto-1": 2 } };
    expect(descansoCurto(d).spentResources).toEqual({ "spell-slot-1": 1 });
  });
  it("paladino 5 / feiticeiro 3: tabela compartilhada, Ataque Extra sem acumular e ações das duas classes", () => {
    const d = subir({ ...base, classId: "paladin" }, "paladin", "paladin", "paladin", "paladin", "sorcerer", "sorcerer", "sorcerer");
    expect(spellSlots2014(d)).toEqual([4, 3, 2]);
    expect(statistics2014(d).classValues.find(v => v.chave === "ataques-por-acao")?.valor).toBe("2");
    const acoes = acoesDeClasse(d, sheet2014(d)).map(a => a.id);
    expect(acoes).toEqual(expect.arrayContaining(["golpe-divino", "imposicao-das-maos", "pontos-em-espaco"]));
    expect(sheet2014(d).resources["lay-on-hands"].maximum).toBe(25);
  });
  it("perícia ao entrar como ladino e especialização usam as escolhas próprias; ficha de classe única não muda", () => {
    const d = subir(base, "rogue");
    const pericia = choices2014(d).find(c => c.id === "mc:rogue:pericia")!;
    expect(pericia.options.length).toBeGreaterThan(5);
    expect(sheet2014(decide2014(d, pericia.id, ["stealth"])).skills).toContain("stealth");
    expect(subir(base, "fighter").classesPorNivel).toBeUndefined();
  });
});
