import { describe, expect, it } from "vitest";
import { choices2014, decide2014, effectiveAbilities2014, motivosDoTalento2014, selected2014, sheet2014, statistics2014, talentosDoPersonagem2014, proficiency2014 } from "./regras-2014";
import { IDS_DE_TALENTO, TALENTOS_AUTOMATIZADOS } from "./talentos-2014";
import { caracteristicasDaFicha } from "../ficha/regrasFicha";
import type { CharacterDraft } from "../rules/character-domain";

const ficha = (classId: string, level: number, raceId = "half-orc", extra: Partial<CharacterDraft> = {}): CharacterDraft => ({ id: "t", name: "T", ruleset: "5e-2014", catalogueVersion: "character-srd-2014-v2",
  baseAbilities: { str: 15, dex: 12, con: 14, int: 10, wis: 10, cha: 8 }, raceId, backgroundId: "acolyte", classId, level, decisions: [], inventory: [], currentHp: 1, temporaryHp: 0, spentResources: {}, ...extra } as CharacterDraft);
const asi = (d: CharacterDraft, id: string) => choices2014(d).find(c => c.id === id)!;

describe("talentos no lugar da melhoria de atributo (2014)", () => {
  it("meio-orc de nível 4: a melhoria de atributo oferece os atributos e os talentos, em uma só escolha", () => {
    const d = ficha("fighter", 4), ch = asi(d, "fighter-asi-4");
    expect(ch.count).toBe(1);
    const ids = ch.options.map(o => o.id);
    expect(ids).toContain("str-plus-two");
    for (const t of ["feat-alert", "feat-lucky", "feat-tough", "feat-sentinel", "feat-resilient"]) expect(ids).toContain(t);
    expect(ids).not.toContain("feat-defensive-duelist");   // Destreza 12 < 13: indisponível
    expect(motivosDoTalento2014(d, "feat-defensive-duelist")).toEqual(["Exige Destreza 13."]);
    expect(motivosDoTalento2014(d, "feat-war-caster")[0]).toMatch(/conjurar/);
    expect(motivosDoTalento2014(d, "feat-lucky")).toEqual([]);
  });
  it("talento e aumento são exclusivos: escolher o talento não soma os atributos; trocar de volta tira o talento", () => {
    const antes = effectiveAbilities2014(ficha("fighter", 4));
    const d = decide2014(ficha("fighter", 4), "fighter-asi-4", ["feat-lucky"]);
    expect(effectiveAbilities2014(d)).toEqual(antes);
    expect(sheet2014(d).features).toContain("feat-lucky");
    expect(talentosDoPersonagem2014(d)).toEqual([{ escolha: "fighter-asi-4", talento: "feat-lucky" }]);
    const aumento = decide2014(d, "fighter-asi-4", ["str-plus-two"]);
    expect(sheet2014(aumento).features).not.toContain("feat-lucky");
    expect(effectiveAbilities2014(aumento).str).toBe(antes.str + 2);
  });
  it("respeita os níveis de cada classe, inclusive as melhorias extras de Guerreiro e Ladino", () => {
    const niveis = (classId: string, nivel: number) => choices2014(ficha(classId, nivel)).filter(c => /-asi-\d+$/.test(c.id)).map(c => Number(c.id.split("-").pop()));
    expect(niveis("fighter", 14)).toEqual([4, 6, 8, 12, 14]);
    expect(niveis("rogue", 12)).toEqual([4, 8, 10, 12]);
    expect(niveis("wizard", 8)).toEqual([4, 8]);
    expect(niveis("wizard", 3)).toEqual([]);
  });
  it("não repete talento já escolhido (inclusive o da raça), mas mantém o que já está na escolha", () => {
    const humano = decide2014(ficha("fighter", 4, "variant-human"), "racial-feat", ["feat-alert"]);
    expect(asi(humano, "fighter-asi-4").options.map(o => o.id)).not.toContain("feat-alert");
    expect(motivosDoTalento2014(humano, "feat-alert")).toEqual(["Já escolhido por este personagem."]);
    const escolhido = decide2014(ficha("fighter", 8), "fighter-asi-4", ["feat-alert"]);
    expect(asi(escolhido, "fighter-asi-8").options.map(o => o.id)).not.toContain("feat-alert");
    expect(asi(escolhido, "fighter-asi-4").options.map(o => o.id)).toContain("feat-alert");   // reabrir não perde a escolha
  });
  it("pré-requisitos de atributo e de armadura são avaliados", () => {
    const destro = ficha("fighter", 4, "half-orc", { baseAbilities: { str: 15, dex: 14, con: 14, int: 10, wis: 10, cha: 8 } as CharacterDraft["baseAbilities"] });
    expect(motivosDoTalento2014(destro, "feat-defensive-duelist")).toEqual([]);
    expect(motivosDoTalento2014(ficha("fighter", 4), "feat-heavy-armor-master")).toEqual([]);   // Guerreiro tem todas as armaduras
    expect(motivosDoTalento2014(ficha("wizard", 4), "feat-heavy-armor-master")[0]).toMatch(/armaduras pesadas/);
    expect(motivosDoTalento2014(ficha("wizard", 4), "feat-war-caster")).toEqual([]);
    expect(motivosDoTalento2014(ficha("wizard", 4, "half-orc", { baseAbilities: { str: 10, dex: 10, con: 10, int: 13, wis: 10, cha: 10 } as CharacterDraft["baseAbilities"] }), "feat-ritual-caster")).toEqual([]);
    expect(motivosDoTalento2014(ficha("fighter", 4), "feat-ritual-caster")[0]).toMatch(/Inteligência 13 ou Sabedoria 13/);
  });
  it("talento com +1 de atributo abre a escolha do atributo e soma 1; Resiliente dá a proficiência na salvaguarda", () => {
    let d = decide2014(ficha("fighter", 4), "fighter-asi-4", ["feat-resilient"]);
    const extra = choices2014(d).find(c => c.id === "fighter-asi-4-talento-atributo")!;
    expect(extra.options).toHaveLength(6);
    const antes = effectiveAbilities2014(d);
    d = decide2014(d, "fighter-asi-4-talento-atributo", ["wis"]);
    expect(effectiveAbilities2014(d).wis).toBe(antes.wis + 1);
    expect(proficiency2014(d)).toContain("save: wis");
    expect(selected2014(d, "fighter-asi-4")).toEqual(["feat-resilient"]);
  });
  it("efeitos automatizados: Duro de Matar, Alerta e Observador funcionam também fora do humano variante", () => {
    const base = ficha("fighter", 4);
    const duro = decide2014(base, "fighter-asi-4", ["feat-tough"]);
    expect(sheet2014(duro).maxHp - sheet2014(base).maxHp).toBe(8);
    expect(statistics2014(decide2014(base, "fighter-asi-4", ["feat-alert"])).initiative).toBe(statistics2014(base).initiative + 5);
    expect(caracteristicasDaFicha(duro, sheet2014(duro)).find(c => c.nome === "Duro de Matar")?.origem).toBe("Talento");
  });
  it("todos os talentos cadastrados estão disponíveis para quem cumpre os requisitos, sem registros duplicados", () => {
    expect(new Set(IDS_DE_TALENTO).size).toBe(IDS_DE_TALENTO.length);
    expect(IDS_DE_TALENTO.length).toBe(42);
    const mago = ficha("wizard", 4, "half-orc", { baseAbilities: { str: 13, dex: 13, con: 10, int: 13, wis: 13, cha: 13 } as CharacterDraft["baseAbilities"] });
    const ids = asi(mago, "wizard-asi-4").options.map(o => o.id);
    expect(IDS_DE_TALENTO.filter(t => !ids.includes(t))).toEqual(["feat-heavily-armored", "feat-heavy-armor-master", "feat-medium-armor-master", "feat-moderately-armored"].sort((a, b) => IDS_DE_TALENTO.indexOf(a) - IDS_DE_TALENTO.indexOf(b)));
    expect(TALENTOS_AUTOMATIZADOS.has("feat-lucky")).toBe(false);
  });
});
