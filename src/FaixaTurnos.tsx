import { useEffect, useRef } from "react";
import { RetratoQuadrado } from "./RetratoCombate";
import { imagemDoMonstro } from "./ficha/imagensCatalogo";
import type { EstadoCombate } from "./combate";

/** Posição de cada combatente em relação ao ativo (0), em ordem circular: anteriores à esquerda (negativos), próximos à direita.
 *  Cada um aparece uma única vez; com número par, a vaga a mais fica entre os próximos. */
export function posicaoNoCarrossel(indice: number, atual: number, total: number): number {
  const adiante = (indice - atual + total) % total;
  return adiante <= Math.floor(total / 2) ? adiante : adiante - total;
}

/** O turno atual fica sempre no centro; a fila inteira desliza. Os cartões mantêm a identidade entre turnos. */
export function FaixaTurnos({ ordem, turno, retratos }: { ordem: EstadoCombate["combatentes"]; turno: EstadoCombate["turno"]; retratos: ReadonlyMap<string, string> }) {
  const atual = ordem.findIndex(c => c.id === turno);
  const anteriores = useRef(new Map<string, number>());
  const posicoes = new Map(ordem.map((c, i) => [c.id, posicaoNoCarrossel(i, atual, ordem.length)]));
  useEffect(() => { anteriores.current = posicoes; });
  if (atual < 0) return null;
  return <div className="faixa-turnos" aria-label="Sequência visual de turnos"><div className="faixa-trilha">{ordem.map((c, i) => {
    const d = posicoes.get(c.id)!, antes = anteriores.current.get(c.id);
    // quem dá a volta (de uma ponta à outra) reaparece no lugar, sem atravessar a faixa
    const volta = antes !== undefined && Math.abs(d - antes) > 1 && Math.sign(d) !== Math.sign(antes);
    return <div key={c.id} style={{ ["--d" as string]: d }} data-posicao={d} className={`faixa-personagem${i === atual ? " ativo" : d < 0 ? " passado" : ""}${c.pvMax && c.pv === 0 ? " derrotado" : ""}${volta ? " volta" : ""}`} aria-current={i === atual ? "step" : undefined} title={c.nome}><RetratoQuadrado tipo={c.ref?.tipo ?? "avulso"} src={c.ref?.tipo === "personagem" ? retratos.get(c.ref.id) : c.ref?.tipo === "monstro" ? imagemDoMonstro(c.ref.id) : undefined} tamanho={60}/><small>{c.nome}</small><span>{c.iniciativa}</span></div>;
  })}</div></div>;
}
