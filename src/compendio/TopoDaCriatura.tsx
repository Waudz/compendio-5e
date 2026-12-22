// Faixas que ficam no topo da ficha de uma criatura (e na consulta rápida): atributos com modificador e a lista de ataques com
// as rolagens, para o mestre ter o essencial do combate sem trocar de aba.
import { formatarModificador, modificadorDe } from "../catalogue/sistemas/dnd5e-2014/formatar";
import type { Monstro } from "../catalogue/sistemas/dnd5e-2014/esquemas";
import { siglaAtributo } from "../catalogue/sistemas/dnd5e-2014/rotulos";
import { RolagensDeAtaque } from "../dnd/CartaoAtaque";
import { formulaDaOpcao, lerAtaque } from "../dnd/rolagens";
import "../consultaRapida.css";

const ORDEM = ["str", "dex", "con", "int", "wis", "cha"] as const;

export function AtributosEmFaixa({ monstro: m }: { monstro: Monstro }) {
  return <section aria-label="Atributos"><ul className="cr-atributos" aria-label="Atributos">{ORDEM.map(a => <li key={a}><abbr>{siglaAtributo(a)}</abbr><strong>{formatarModificador(modificadorDe(m.atributos[a]))}</strong><small>{m.atributos[a]}</small></li>)}</ul></section>;
}

/** Ações com jogada de ataque (corpo a corpo, à distância ou de magia), na ordem do texto. */
export const ataquesDaCriatura = (m: Monstro) => m.acoes.flatMap(a => { const ataque = lerAtaque(a.t); return ataque ? [{ nome: a.n, ataque }] : []; });

export function AtaquesDaCriatura({ monstro, desvantagem = false }: { monstro: Monstro; desvantagem?: boolean }) {
  const lista = ataquesDaCriatura(monstro);
  if (!lista.length) return null;
  return <section className="cr-ataques" aria-label="Ataques"><h2>Ataques</h2>
    <ul>{lista.map(({ nome, ataque }) => <li key={nome}>
      <span className="cr-ataque-nome"><strong>{nome}</strong><small className="muted"> {ataque.bonus < 0 ? "−" : "+"}{Math.abs(ataque.bonus)}{ataque.dano[0] ? ` · ${formulaDaOpcao(ataque.dano[0])}` : ""}</small></span>
      <RolagensDeAtaque nome={nome} ataque={ataque} desvantagem={desvantagem}/>
    </li>)}</ul>
  </section>;
}
