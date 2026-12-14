// Aviso de saída de moedas depois de uma compra: quem pagou, quanto, quais moedas saíram (e o troco) e o saldo que ficou.
import { MOEDAS } from "../moedas/moedas";
import { textoDoTotal } from "../itens/Movimentacao";
import type { Preco } from "./Comercio";

export type Saldo = Partial<Record<Preco["u"], number>>;
const moedas = (s: Saldo) => textoDoTotal([...MOEDAS].reverse().flatMap(m => (s[m.chave] ? [{ u: m.chave, v: s[m.chave]! }] : [])));

export function textoDoPagamento(nome: string, cobrado: readonly Preco[], antes?: Saldo, depois?: Saldo): string {
  const base = `${nome} pagou ${textoDoTotal(cobrado)}.`;
  if (!antes || !depois) return base;
  const diferenca = (de: Saldo, para: Saldo) => Object.fromEntries(MOEDAS.flatMap(m => { const d = (de[m.chave] ?? 0) - (para[m.chave] ?? 0); return d > 0 ? [[m.chave, d]] : []; })) as Saldo;
  const saiu = diferenca(antes, depois), troco = diferenca(depois, antes);
  if (!Object.keys(saiu).length) return base;
  return `${base} Saíram ${moedas(saiu)}${Object.keys(troco).length ? `, troco de ${moedas(troco)}` : ""}. Saldo: ${moedas(depois)}.`;
}
