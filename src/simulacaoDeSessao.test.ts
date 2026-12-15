/** Simulação de uma sessão inteira com os motores reais (sem componentes soltos): criação e evolução de personagens, combate com iniciativa,
 *  ações de classe e exaustão, concentração, criaturas derrotadas, loot do encontro até a distribuição e descansos. */
import { describe, expect, it } from "vitest";
import { executarAcao, concentrarEm } from "./ficha/acoesDeClasse";
import { definirExaustao, descansoCurto, descansoLongo, lerEstadoJogo, pvMaximoComExaustao, resumoDeDescanso, deslocamentoComExaustao } from "./ficha/estadoJogo";
import { progressLevel2014, resourceLabel2014, sheet2014, statistics2014 } from "./criador/regras-2014";
import { adicionar, alterarPv, combateVazio, iniciarCombate, ordenar, proximoTurno, rolarD20, type Encontro } from "./combate";
import { ajustarColeta, ajustarDistribuicao, completarLinhas, estadoLoot, marcarEncontrado, pendenciasLoot } from "./loot";
import { avisosDeDano } from "./vitais/regrasDeDano";
import type { CharacterDraft } from "./rules/character-domain";

const personagem = (id: string, classId: string, level: number, atributos: Partial<CharacterDraft["baseAbilities"]> = {}): CharacterDraft => ({
  id, name: id, ruleset: "5e-2014", catalogueVersion: "character-srd-2014-v2",
  baseAbilities: { str: 14, dex: 12, con: 14, int: 12, wis: 12, cha: 14, ...atributos }, raceId: "human", backgroundId: "acolyte", classId, level,
  decisions: [], currentHp: 1, temporaryHp: 0, spentResources: {}, inventory: [] });
const sequencia = (...v: number[]) => { let i = 0; return () => v[i++ % v.length]; };

describe("simulação de sessão", () => {
  it("criação -> evolução -> combate -> ações -> derrota -> loot -> descansos", () => {
    // 1. criação de três personagens e conferência da progressão
    let guerreiro = personagem("Brann", "fighter", 5), paladino = personagem("Isolde", "paladin", 5), mago = personagem("Orrin", "wizard", 5, { int: 16 });
    expect(sheet2014(guerreiro).resources["second-wind"]?.maximum).toBe(1);
    expect(sheet2014(paladino).resources["spell-slot-1"]?.maximum).toBe(4);
    expect(sheet2014(mago).resources["spell-slot-3"]?.maximum).toBe(2);
    expect(statistics2014(guerreiro).prof).toBe(3);

    // 2. a progressão do nível: PV e recursos crescem sem perder o que já estava
    const pvAntes = sheet2014(guerreiro).maxHp;
    guerreiro = progressLevel2014(guerreiro, 6); mago = progressLevel2014(mago, 6);
    expect(sheet2014(guerreiro).maxHp).toBeGreaterThan(pvAntes);
    expect(sheet2014(mago).resources["spell-slot-3"]?.maximum).toBe(3);
    expect(statistics2014(guerreiro).prof).toBe(3);

    // 3. combate: o guerreiro está com exaustão 3 e rola a iniciativa com desvantagem; os demais, normal
    guerreiro = definirExaustao(guerreiro, 3);
    expect(rolarD20(2, sequencia(0.9, 0.1), lerEstadoJogo(guerreiro).exaustao >= 1).dado).toBe(3);
    let combate = combateVazio();
    for (const [id, nome, ini, lado, pv] of [["g", "Brann", 3 + 2, "aliado", 40], ["p", "Isolde", 16, "aliado", 38], ["m", "Orrin", 12, "aliado", 28], ["o1", "Goblin 1", 14, "inimigo", 7], ["o2", "Goblin 2", 9, "inimigo", 7]] as const)
      combate = adicionar(combate, { id, nome, iniciativa: ini, lado, pv, pvMax: pv });
    expect(ordenar(combate.combatentes).map(c => c.id)).toEqual(["p", "o1", "m", "o2", "g"]);
    expect(combate.turno).toBeNull();   // a preparação da Iniciativa (0065) só abre o turno ao iniciar
    combate = iniciarCombate(combate);
    expect(combate.turno).toBe("p");   // abre no maior da ordem
    for (let i = 0; i < 5; i++) combate = proximoTurno(combate);
    expect(combate.rodada).toBe(2);

    // 4. efeitos da exaustão 3: deslocamento pela metade e PV máximo mantido (4+ reduz)
    expect(deslocamentoComExaustao(9, 3)).toBe(4.5);
    expect(pvMaximoComExaustao(sheet2014(guerreiro).maxHp, 3)).toBe(sheet2014(guerreiro).maxHp);
    expect(pvMaximoComExaustao(sheet2014(guerreiro).maxHp, 4)).toBe(Math.floor(sheet2014(guerreiro).maxHp / 2));

    // 5. ações de classe consomem recursos de verdade
    const folego = executarAcao(guerreiro, sheet2014(guerreiro), "retomar-folego", { aleatorio: () => 0.5 });
    expect(folego.ok && folego.cura).toBe(6 + 6); guerreiro = folego.ok ? folego.draft : guerreiro;
    expect(sheet2014(guerreiro).resources["second-wind"]?.remaining).toBe(0);
    expect(executarAcao(guerreiro, sheet2014(guerreiro), "retomar-folego")).toMatchObject({ ok: false });
    const golpe = executarAcao(paladino, sheet2014(paladino), "golpe-divino", { valor: 2, critico: true, aleatorio: () => 0.5 });
    expect(golpe.ok && golpe.texto).toContain("6d8"); paladino = golpe.ok ? golpe.draft : paladino;
    expect(sheet2014(paladino).resources["spell-slot-2"]?.remaining).toBe(sheet2014(paladino).resources["spell-slot-2"]!.maximum! - 1);

    // 6. concentração: o mago conjura e leva dano; o aviso traz a CD
    const conc = concentrarEm(mago, "Imobilizar Pessoa"); mago = conc.draft;
    expect(lerEstadoJogo(mago).concentracao).toBe("Imobilizar Pessoa");
    expect(avisosDeDano(28, 0, 28, 24, "Imobilizar Pessoa").join(" ")).toContain("CD 12");
    combate = alterarPv(combate, "m", -24); expect(combate.combatentes.find(c => c.id === "m")?.pv).toBe(4);

    // 7. os goblins caem e o loot do encontro chega até a distribuição
    combate = alterarPv(alterarPv(combate, "o1", -7), "o2", -7);
    expect(combate.combatentes.filter(c => c.lado === "inimigo").every(c => c.pv === 0)).toBe(true);
    const loot = [{ id: "l1", nome: "Adaga", quantidade: 1 }, { id: "l2", moeda: "gp" as const, nome: "Ouro", quantidade: 5 }];
    let encontro: Encontro = { id: "e1", nome: "Emboscada", participantes: [{ id: "p1", nome: "Goblin", quantidade: 2, pv: 7, ca: 15, loot }],
      atual: { criaturas: [1, 2].map(n => ({ id: `p1#${n}`, participanteId: "p1", nome: `Goblin ${n}`, situacao: "derrotada" as const })) } };
    encontro = { ...encontro, atual: { ...encontro.atual!, loot: completarLinhas(encontro) } };
    const linhas = encontro.atual!.loot!;
    expect(linhas).toHaveLength(4);   // 2 criaturas x 2 itens, cada uma com o seu
    expect(pendenciasLoot(encontro)).toEqual(["4 item(ns) de loot sem distribuir"]);
    for (const l of linhas) {
      expect(estadoLoot(l)).toBe("disponivel");
      encontro = marcarEncontrado(encontro, l.id, true);
      encontro = ajustarColeta(encontro, l.id, l.quantidade);
      encontro = ajustarDistribuicao(encontro, l.id, l.quantidade);
    }
    expect(encontro.atual!.loot!.every(l => estadoLoot(l) === "distribuido")).toBe(true);
    expect(pendenciasLoot(encontro)).toEqual([]);

    // 8. descansos: o curto devolve o que é de curto; o longo, tudo, e tira um nível de exaustão
    const curto = descansoCurto(guerreiro);
    expect(sheet2014(curto).resources["second-wind"]?.remaining).toBe(1);
    expect(resumoDeDescanso(guerreiro, curto, resourceLabel2014).length).toBeGreaterThan(0);
    const longo = descansoLongo(paladino, sheet2014(paladino).maxHp); if (!longo.ok) throw new Error(longo.motivo);
    expect(sheet2014(longo.draft).resources["spell-slot-2"]?.remaining).toBe(sheet2014(longo.draft).resources["spell-slot-2"]!.maximum);
    const exausto = descansoLongo(guerreiro, sheet2014(guerreiro).maxHp); if (!exausto.ok) throw new Error(exausto.motivo);
    expect(lerEstadoJogo(exausto.draft).exaustao).toBe(2);
  });
});
