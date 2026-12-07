import { describe, expect, it } from "vitest";
import type { CharacterDraft } from "../rules/character-domain";
import { sheet2014, statistics2014 } from "../criador/regras-2014";
import { acoesDeClasse, concentrarEm, encerrarConcentracao, espacoEmPontos, executarAcao, pontosEmEspaco, recuperacaoArcana } from "./acoesDeClasse";
import { definirExaustao, descansoCurto, descansoLongo, deslocamentoComExaustao, efeitosDaExaustao, lerEstadoJogo, resumoDeDescanso } from "./estadoJogo";

const ficha = (classId: string, level: number, gasto: Record<string, number> = {}, extra: Partial<CharacterDraft["baseAbilities"]> = {}): CharacterDraft => ({
  id: "x", name: "T", ruleset: "5e-2014", catalogueVersion: "character-srd-2014-v2",
  baseAbilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10, ...extra }, raceId: "human", backgroundId: "acolyte", classId, level,
  decisions: [], currentHp: 1, temporaryHp: 0, spentResources: gasto, inventory: [] });
const meio = () => 0.5; // d10 -> 6, d6 -> 4
const rodar = (d: CharacterDraft, id: string, o = {}) => executarAcao(d, sheet2014(d), id, { aleatorio: meio, ...o });
const gasto = (d: CharacterDraft, id: string) => d.spentResources[id] ?? 0;

describe("ações de classe acionáveis", () => {
  it("Guerreiro: Retomar o Fôlego gasta o uso, cura 1d10 + nível e esgota; Surto de Ação gasta o surto", () => {
    const d = ficha("fighter", 3), r = rodar(d, "retomar-folego");
    expect(r.ok && r.cura).toBe(6 + 3); expect(r.ok && gasto(r.draft, "second-wind")).toBe(1);
    expect(r.ok && rodar(r.draft, "retomar-folego")).toMatchObject({ ok: false });
    const s = rodar(d, "surto-de-acao"); expect(s.ok && gasto(s.draft, "actionSurges")).toBe(1);
  });
  it("Monge: ações de Ki só a partir do nível 2; Atordoante só do 5; cada uma gasta 1 Ki e acaba quando zera", () => {
    expect(acoesDeClasse(ficha("monk", 1), sheet2014(ficha("monk", 1))).length).toBe(0);
    expect(acoesDeClasse(ficha("monk", 2), sheet2014(ficha("monk", 2))).map(a => a.id)).toEqual(["rajada-de-golpes", "defesa-paciente", "passo-do-vento"]);
    const d5 = ficha("monk", 5); expect(acoesDeClasse(d5, sheet2014(d5)).some(a => a.id === "ataque-atordoante")).toBe(true);
    const r = rodar(ficha("monk", 3), "rajada-de-golpes"); expect(r.ok && gasto(r.draft, "kiPoints")).toBe(1);
    expect(rodar(ficha("monk", 3, { kiPoints: 3 }), "rajada-de-golpes")).toMatchObject({ ok: false });
  });
  it("Bárbaro: Fúria gasta um uso e liga o estado; não reinicia ativa; encerrar não devolve o uso", () => {
    const d = ficha("barbarian", 3), r = rodar(d, "furia");
    expect(r.ok && gasto(r.draft, "rageCount")).toBe(1); expect(r.ok && lerEstadoJogo(r.draft).furia).toBe(true);
    if (!r.ok) throw new Error();
    expect(acoesDeClasse(r.draft, sheet2014(r.draft)).map(a => a.id)).toEqual(["encerrar-furia"]);
    const fim = rodar(r.draft, "encerrar-furia"); expect(fim.ok && lerEstadoJogo(fim.draft).furia).toBe(false); expect(fim.ok && gasto(fim.draft, "rageCount")).toBe(1);
  });
  it("Paladino: Cura pelas Mãos gasta N da reserva (5 x nível), cura N e recusa passar do que resta", () => {
    const d = ficha("paladin", 2), r = rodar(d, "imposicao-das-maos", { valor: 4 });
    expect(r.ok && r.cura).toBe(4); expect(r.ok && gasto(r.draft, "lay-on-hands")).toBe(4);
    expect(rodar(d, "imposicao-das-maos", { valor: 11 })).toMatchObject({ ok: false }); expect(rodar(d, "imposicao-das-maos", {})).toMatchObject({ ok: false });
  });
  it("Bardo: Inspiração gasta um uso; Ladino: Furtivo rola os dados do nível", () => {
    const b = rodar(ficha("bard", 3, {}, { cha: 16 }), "inspiracao-de-bardo"); expect(b.ok && gasto(b.draft, "bardic-inspiration")).toBe(1);
    const l = rodar(ficha("rogue", 5), "ataque-furtivo", { furtivo: "3d6" }); expect(l.ok && l.texto).toMatch(/\[4, 4, 4\] = 12/);
    expect(rodar(ficha("rogue", 5), "ataque-furtivo", {})).toMatchObject({ ok: false });
  });
  it("Mago: Recuperação Arcana respeita a soma (metade do nível, arredondada para cima), o limite de 5º e o uso único", () => {
    const d = ficha("wizard", 4, { "spell-slot-1": 3, "spell-slot-2": 2 }, { int: 16 }), sh = sheet2014(d);
    expect(recuperacaoArcana(d, sh, [2])).toMatchObject({ ok: true });
    expect(recuperacaoArcana(d, sh, [2, 1])).toMatchObject({ ok: false });
    const ok = recuperacaoArcana(d, sh, [1, 1]); expect(ok.ok && gasto(ok.draft, "spell-slot-1")).toBe(1); expect(ok.ok && gasto(ok.draft, "arcane-recovery")).toBe(1);
    if (ok.ok) expect(recuperacaoArcana(ok.draft, sheet2014(ok.draft), [1])).toMatchObject({ ok: false });
    expect(recuperacaoArcana(ficha("wizard", 4, {}, { int: 16 }), sheet2014(ficha("wizard", 4)), [1])).toMatchObject({ ok: false });
  });
  it("Feiticeiro: espaço vira pontos (limitado ao máximo) e pontos viram espaço pelo custo da tabela", () => {
    const d = ficha("sorcerer", 3, { sorceryPoints: 3 }, { cha: 16 }), sh = sheet2014(d);
    const a = espacoEmPontos(d, sh, 1); expect(a.ok && gasto(a.draft, "sorceryPoints")).toBe(2); expect(a.ok && gasto(a.draft, "spell-slot-1")).toBe(1);
    const cheio = ficha("sorcerer", 3, {}, { cha: 16 }); expect(espacoEmPontos(cheio, sheet2014(cheio), 1)).toMatchObject({ ok: false });
    const g = ficha("sorcerer", 3, { "spell-slot-2": 1 }, { cha: 16 }), c = pontosEmEspaco(g, sheet2014(g), 2);
    expect(c.ok && gasto(c.draft, "sorceryPoints")).toBe(3); expect(c.ok && gasto(c.draft, "spell-slot-2")).toBe(0);
    expect(pontosEmEspaco(g, sheet2014(g), 6)).toMatchObject({ ok: false });
  });
  it("outras classes: Clérigo e Druida têm os recursos acionáveis; Guerreiro de nível 1 não tem Surto de Ação", () => {
    const c = ficha("cleric", 2, {}, { wis: 16 }); expect(acoesDeClasse(c, sheet2014(c)).map(a => a.id)).toContain("canalizar-divindade");
    const dr = ficha("druid", 2, {}, { wis: 16 }); expect(acoesDeClasse(dr, sheet2014(dr)).map(a => a.id)).toContain("forma-selvagem");
    const f = ficha("fighter", 1); expect(acoesDeClasse(f, sheet2014(f)).map(a => a.id)).toEqual(["retomar-folego"]);
  });
  it("estatísticas de classe: o dado de Furtivo do nível chega às ações do ladino", () => {
    const d = ficha("rogue", 5), v = statistics2014(d).classValues.find(x => x.chave === "furtivo");
    expect(v?.valor).toBe("3d6");
  });
});

describe("concentração única e descansos", () => {
  it("concentrar numa magia nova encerra a anterior; encerrar limpa", () => {
    const a = concentrarEm(ficha("wizard", 3), "Bênção"), b = concentrarEm(a.draft, "Hipnotizar");
    expect(a.encerrou).toBe(""); expect(b.encerrou).toBe("Bênção"); expect(lerEstadoJogo(b.draft).concentracao).toBe("Hipnotizar");
    expect(lerEstadoJogo(encerrarConcentracao(b.draft)).concentracao).toBe("");
  });
  it("descanso longo devolve recursos, encerra Fúria e Concentração e o resumo lista o que voltou", () => {
    const r = rodar(ficha("barbarian", 3, { "hit-dice": 3 }), "furia");
    if (!r.ok) throw new Error();
    const antes = concentrarEm(r.draft, "Escudo").draft, longo = descansoLongo(antes, 30);
    if (!longo.ok) throw new Error();
    const resumo = resumoDeDescanso(antes, longo.draft, id => id);
    expect(resumo).toEqual(expect.arrayContaining(["rageCount: 1", "hit-dice: 1", "Fúria encerrada", "Concentração encerrada: Escudo"]));
    expect(lerEstadoJogo(longo.draft).furia).toBe(false);
  });
  it("descanso curto devolve só o que volta no curto (Ki, Retomar o Fôlego) e encerra a Fúria", () => {
    const antes = ficha("monk", 3, { kiPoints: 2, "spell-slot-1": 1 }), depois = descansoCurto(antes);
    expect(resumoDeDescanso(antes, depois, id => id)).toEqual(["kiPoints: 2"]);
  });
});

describe("recursos personalizados do mestre", () => {
  const com = (recursos: unknown) => ({ ...ficha("fighter", 3), play: { recursos } }) as CharacterDraft;
  it("lê com segurança, limita usados ao máximo e ignora lixo", () => {
    const e = lerEstadoJogo(com([{ id: "a", nome: "Dados de Superioridade", maximo: 4, usados: 9, recarga: "curto" }, { id: "b", nome: "", maximo: 3 }, { nome: "x", maximo: 2 }, "lixo"]));
    expect(e.recursos).toEqual([{ id: "a", nome: "Dados de Superioridade", maximo: 4, usados: 4, recarga: "curto" }]);
  });
  it("descanso curto devolve os de recarga curta; o longo devolve tudo menos os manuais; o resumo lista o que voltou", () => {
    const d = com([{ id: "a", nome: "Superioridade", maximo: 4, usados: 3, recarga: "curto" }, { id: "b", nome: "Bênção", maximo: 2, usados: 1, recarga: "longo" }, { id: "c", nome: "Carga", maximo: 3, usados: 2, recarga: "nenhuma" }]);
    const curto = descansoCurto(d);
    expect(lerEstadoJogo(curto).recursos.map(r => r.usados)).toEqual([0, 1, 2]);
    expect(resumoDeDescanso(d, curto, id => id)).toContain("Superioridade: 3");
    const longo = descansoLongo(d, 30); if (!longo.ok) throw new Error();
    expect(lerEstadoJogo(longo.draft).recursos.map(r => r.usados)).toEqual([0, 0, 2]);
  });
});

describe("exaustão por níveis (2014)", () => {
  it("acumula efeitos, limita de 0 a 6 e mexe no deslocamento", () => {
    expect(efeitosDaExaustao(0)).toEqual([]); expect(efeitosDaExaustao(2)).toHaveLength(2); expect(efeitosDaExaustao(9)).toHaveLength(6);
    expect([1, 2, 4, 5].map(n => deslocamentoComExaustao(9, n))).toEqual([9, 4.5, 4.5, 0]);
    const d = ficha("fighter", 3);
    expect(lerEstadoJogo(definirExaustao(d, 3)).exaustao).toBe(3); expect(definirExaustao(d, 7)).toBe(d); expect(definirExaustao(d, -1)).toBe(d);
  });
  it("o descanso longo reduz um nível e o resumo avisa", () => {
    const d = definirExaustao(ficha("fighter", 3), 3), longo = descansoLongo(d, 30); if (!longo.ok) throw new Error();
    expect(lerEstadoJogo(longo.draft).exaustao).toBe(2); expect(resumoDeDescanso(d, longo.draft, id => id)).toContain("Exaustão: nível 3 para 2");
    expect(lerEstadoJogo(descansoCurto(d)).exaustao).toBe(3);
  });
});

describe("Golpe Divino (paladino)", () => {
  it("aparece a partir do 2º nível, gasta o espaço escolhido e rola (1 + círculo)d8, máx. 5d8", () => {
    expect(acoesDeClasse(ficha("paladin", 1), sheet2014(ficha("paladin", 1))).some(x => x.id === "golpe-divino")).toBe(false);
    const d = ficha("paladin", 5), r = rodar(d, "golpe-divino", { valor: 2 });
    expect(r.ok && r.texto).toMatch(/3d8 \[5, 5, 5\] = 15 de dano radiante/);
    expect(r.ok && gasto(r.draft, "spell-slot-2")).toBe(1);
    expect(rodar(ficha("paladin", 17), "golpe-divino", { valor: 5 })).toMatchObject({ ok: true, texto: expect.stringContaining("5d8") });
  });
  it("morto-vivo ou ínfero soma 1d8 e o crítico dobra os dados", () => {
    const d = ficha("paladin", 5);
    expect(rodar(d, "golpe-divino", { valor: 1, maldito: true })).toMatchObject({ texto: expect.stringContaining("3d8") });
    expect(rodar(d, "golpe-divino", { valor: 1, critico: true })).toMatchObject({ texto: expect.stringContaining("4d8") });
  });
  it("sem espaço do círculo, ou círculo inválido, não gasta nada", () => {
    const d = ficha("paladin", 5, { "spell-slot-1": 4 });
    expect(rodar(d, "golpe-divino", { valor: 1 })).toMatchObject({ ok: false });
    expect(rodar(d, "golpe-divino", { valor: 0 })).toMatchObject({ ok: false });
    expect(rodar(d, "golpe-divino", { valor: 6 })).toMatchObject({ ok: false });
  });
});
