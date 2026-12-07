import { describe, expect, it } from "vitest";
import { ataquesPorAcao, bonusDeProficiencia, caSemArmadura, dadosDeVida, espacosDeMagia, magiaDePacto, nivelDeConjurador, nivelTotal, prerequisitosDeMulticlasse, proficienciasAoEntrar, pvAoSubir } from "./multiclasse-2014";

const a = { str: 10, dex: 10, con: 14, int: 10, wis: 10, cha: 10 };
describe("multiclasse 2014", () => {
  it("o bônus de proficiência segue o nível total", () => {
    expect(nivelTotal([{ classId: "fighter", level: 3 }, { classId: "wizard", level: 2 }])).toBe(5);
    expect([1, 4, 5, 8, 9, 12, 13, 16, 17, 20].map(bonusDeProficiencia)).toEqual([2, 2, 3, 3, 4, 4, 5, 5, 6, 6]);
  });
  it("exige 13 no atributo da classe atual e da nova", () => {
    expect(prerequisitosDeMulticlasse({ ...a, str: 13 }, ["fighter"], "wizard")).toEqual({ ok: false, faltam: ["Inteligência 13 (wizard)"] });
    expect(prerequisitosDeMulticlasse({ ...a, dex: 13, int: 13 }, ["fighter"], "wizard").ok).toBe(true);   // guerreiro: Força OU Destreza
    expect(prerequisitosDeMulticlasse({ ...a, dex: 13 }, ["monk"], "rogue").faltam).toEqual(["Sabedoria 13 (monk)"]);
    expect(prerequisitosDeMulticlasse({ ...a, str: 13, cha: 13 }, ["paladin"], "bard").ok).toBe(true);
  });
  it("proficiências ganhas só nas classes seguintes, nunca na primeira", () => {
    expect(proficienciasAoEntrar("fighter", true)).toEqual({ armaduras: [], armas: [], ferramentas: [], pericias: 0 });
    expect(proficienciasAoEntrar("wizard", false)).toEqual({ armaduras: [], armas: [], ferramentas: [], pericias: 0 });
    expect(proficienciasAoEntrar("rogue", false)).toMatchObject({ armaduras: ["armadura leve"], ferramentas: ["ferramentas de ladrão"], pericias: 1 });
    expect(proficienciasAoEntrar("cleric", false).armaduras).toEqual(["armadura leve", "armadura média", "escudos"]);
  });
  it("espaços compartilhados: completos somam tudo, paladino e patrulheiro metade, bruxo fica de fora", () => {
    const classes = [{ classId: "wizard", level: 3 }, { classId: "paladin", level: 4 }, { classId: "warlock", level: 2 }];
    expect(nivelDeConjurador(classes)).toBe(5);   // 3 + 2; o bruxo não entra
    expect(espacosDeMagia(classes).compartilhados).toEqual([4, 3, 2]);
    expect(espacosDeMagia(classes).pacto).toEqual({ espacos: 2, circulo: 1 });
    expect(espacosDeMagia([{ classId: "fighter", level: 5 }]).compartilhados).toEqual([]);
    expect(espacosDeMagia([{ classId: "wizard", level: 20 }]).compartilhados).toEqual([4, 3, 3, 3, 3, 2, 2, 1, 1]);
    expect(nivelDeConjurador([{ classId: "fighter", level: 9 }], ["fighter"])).toBe(3);   // Cavaleiro Místico: um terço
  });
  it("Magia de Pacto: espaços e círculo por nível de bruxo, separada dos compartilhados", () => {
    expect([1, 2, 3, 5, 7, 9, 11, 17].map(n => magiaDePacto(n))).toEqual([
      { espacos: 1, circulo: 1 }, { espacos: 2, circulo: 1 }, { espacos: 2, circulo: 2 }, { espacos: 2, circulo: 3 },
      { espacos: 2, circulo: 4 }, { espacos: 2, circulo: 5 }, { espacos: 3, circulo: 5 }, { espacos: 4, circulo: 5 }]);
    expect(magiaDePacto(0)).toBeNull();
  });
  it("dados de vida por tipo e PV ao subir por classe", () => {
    expect(dadosDeVida([{ classId: "fighter", level: 3 }, { classId: "wizard", level: 2 }, { classId: "paladin", level: 1 }])).toEqual({ 10: 4, 6: 2 });
    expect(pvAoSubir("fighter", 2, { primeiroNivelDoPersonagem: true })).toBe(12);
    expect(pvAoSubir("wizard", 2)).toBe(6);   // média 4 + 2
    expect(pvAoSubir("wizard", -3, { rolado: 1 })).toBe(1);   // nunca menos de 1
  });
  it("Ataque Extra não se acumula entre classes", () => {
    expect(ataquesPorAcao([{ classId: "fighter", level: 5 }, { classId: "paladin", level: 5 }])).toBe(2);
    expect(ataquesPorAcao([{ classId: "fighter", level: 11 }, { classId: "monk", level: 5 }])).toBe(3);
    expect(ataquesPorAcao([{ classId: "fighter", level: 4 }, { classId: "wizard", level: 8 }])).toBe(1);
  });
  it("Defesa sem Armadura do bárbaro e do monge não se combinam: vale a melhor", () => {
    const at = { str: 10, dex: 14, con: 16, int: 10, wis: 12, cha: 10 };
    expect(caSemArmadura([{ classId: "barbarian", level: 1 }, { classId: "monk", level: 1 }], at)).toBe(15);   // 10 + 2 + 3 (Con) > 10 + 2 + 1 (Sab)
    expect(caSemArmadura([{ classId: "monk", level: 1 }], at, true)).toBe(12);   // escudo anula a do monge
  });
});
