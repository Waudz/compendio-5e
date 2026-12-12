import { describe, expect, it } from "vitest";
import { adicionarCriaturas, definirHabilidades, duplicarEncontro, duplicarParticipante, editarParticipante, lerEncontros, type Encontro } from "./combate";
import { instanciasParaEnviar } from "./combate";

const acao = (n: string, t: string) => ({ n, en: n, t, tr: true, grupo: "ACTION" as const });
const lancaPorAdaga = { tracos: [], acoes: [acao("Adaga", "Ataque Corpo a Corpo com Arma: +3 para atingir, alcance 1,5 m, um alvo. Acerto: 3 (1d4 + 1) de dano perfurante.")] };
const comGuardas = (): Encontro => adicionarCriaturas({ id: "e1", nome: "Ponte", participantes: [] }, { nome: "Guarda", pv: 11, ca: 16, ref: { tipo: "monstro", id: "guard" } }, 2);

describe("habilidades próprias da criatura de encontro", () => {
  it("só a criatura escolhida muda; as outras e o Bestiário continuam como estavam", () => {
    const enc = comGuardas(), [a, b] = enc.participantes;
    const novo = definirHabilidades(enc, a.id, lancaPorAdaga);
    expect(novo.participantes[0].habilidades).toEqual(lancaPorAdaga);
    expect(novo.participantes[1].habilidades).toBeUndefined();
    expect(novo.participantes[0]).toMatchObject({ pv: 11, ca: 16, ref: { tipo: "monstro", id: "guard" } });
    expect(b).toEqual(novo.participantes[1]);
  });
  it("restaurar remove a personalização; valor fora do esquema mantém o encontro", () => {
    const enc = comGuardas(), id = enc.participantes[0].id;
    const com = definirHabilidades(enc, id, lancaPorAdaga);
    expect(definirHabilidades(com, id, null).participantes[0].habilidades).toBeUndefined();
    expect(definirHabilidades(enc, id, { tracos: [], acoes: [{ n: "", en: "", t: "", tr: true }] })).toBe(enc);
  });
  it("sobrevive a editar, salvar e reabrir (JSON), duplicar a criatura e duplicar o encontro", () => {
    let enc = definirHabilidades(comGuardas(), comGuardas().participantes[0].id, null);
    enc = comGuardas(); const id = enc.participantes[0].id;
    enc = definirHabilidades(enc, id, lancaPorAdaga);
    enc = editarParticipante(enc, id, { nome: "Guarda 1", pv: 12 });
    expect(enc.participantes[0].habilidades).toEqual(lancaPorAdaga);
    expect(lerEncontros(JSON.stringify([enc]))[0].participantes[0].habilidades).toEqual(lancaPorAdaga);
    const dup = duplicarParticipante(enc, id);
    expect(dup.participantes[1].habilidades).toEqual(lancaPorAdaga); expect(dup.participantes[1].id).not.toBe(id);
    const copia = duplicarEncontro(enc);
    expect(copia.participantes[0].habilidades).toEqual(lancaPorAdaga);
    expect(instanciasParaEnviar(enc).length).toBe(2);   // iniciar o encontro continua enviando todas as criaturas
  });
  it("conteúdo inválido guardado é descartado na leitura sem derrubar o encontro", () => {
    const enc = comGuardas(); const bruto = JSON.parse(JSON.stringify([enc]));
    bruto[0].participantes[0].habilidades = { tracos: [], acoes: [{ n: 1 }] };
    expect(lerEncontros(JSON.stringify(bruto))[0].participantes[0].habilidades).toBeUndefined();
  });
});

import { comHabilidadesDaInstancia } from "./HabilidadesDaCriatura";
import { lerAtaque } from "./dnd/rolagens";
describe("habilidades efetivas (consulta, encontro e Iniciativa usam a mesma resolução)", () => {
  const lanca = acao("Lança", "Ataque Corpo a Corpo com Arma: +3 para atingir, alcance 1,5 m ou distância 6/18 m, um alvo. Acerto: 4 (1d6 + 1) de dano perfurante.");
  const guarda = { tracos: [], acoes: [lanca] };
  const adaga = acao("Adaga", "Ataque Corpo a Corpo com Arma: +3 para atingir, alcance 1,5 m, um alvo. Acerto: 3 (1d4 + 1) de dano perfurante.");
  it("Guarda com a Lança trocada pela Adaga: a Lança some da instância e continua no Bestiário e nas outras", () => {
    const propria = { tracos: [], acoes: [adaga] };
    const efetiva = comHabilidadesDaInstancia(guarda, propria);
    expect(efetiva.acoes.map(a => a.n)).toEqual(["Adaga"]);
    expect(comHabilidadesDaInstancia(guarda, undefined).acoes.map(a => a.n)).toEqual(["Lança"]);   // criatura sem personalização
    expect(guarda.acoes.map(a => a.n)).toEqual(["Lança"]);   // o original não é tocado
    expect(lerAtaque(efetiva.acoes[0].t)).toMatchObject({ bonus: 3 });
  });
  it("excluir todas as habilidades vale (lista vazia); só restaurar explicitamente (nulo) volta às originais", () => {
    expect(comHabilidadesDaInstancia(guarda, { tracos: [], acoes: [] }).acoes).toEqual([]);
    expect(comHabilidadesDaInstancia(guarda, null).acoes).toHaveLength(1);
  });
});
