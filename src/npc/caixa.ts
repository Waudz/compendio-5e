// Contas do caixa do comércio (compra coletiva). Tudo em cobre, sem arredondar dinheiro: quem paga, quanto, e como fica a bolsa
// de cada pagador depois do troco. O servidor (0064/0066/0067) faz a operação de verdade; aqui só se monta o pedido e se mostra
// ao mestre, antes de confirmar, o mesmo resultado que o banco vai gravar.
import { MOEDAS, type Carteira, type ChaveMoeda } from "../moedas/moedas";
import { ratearProporcional } from "../itens/pagamentoColetivo";

export type Precificada = { destino: string; quantidade: number; preco?: { v: number; u: ChaveMoeda }; gratis?: boolean };
export type QuemPaga = "recebe" | "um" | "igual" | "manual";
export type Pagamento = { pagador: string; valor: number; moeda: ChaveMoeda };

const VALOR = Object.fromEntries(MOEDAS.map(m => [m.chave, m.valorEmCobre])) as Record<ChaveMoeda, number>;
export const cobreDe = (p?: { v: number; u: ChaveMoeda }) => (p ? p.v * VALOR[p.u] : 0);
export const subtotalDaLinha = (l: Precificada) => (l.gratis ? 0 : cobreDe(l.preco) * l.quantidade);

/** A menor moeda ativa: nenhuma parcela pode ser menor que ela. */
export const unidadeDaCampanha = (ativas: readonly ChaveMoeda[]) => MOEDAS.find(m => ativas.includes(m.chave))?.valorEmCobre ?? 1;

/** Total com desconto percentual, arredondado para a menor moeda ativa (nunca cobra mais que o total sem desconto). */
export function comDesconto(total: number, desconto: number, ativas: readonly ChaveMoeda[]): number {
  if (!(desconto > 0)) return total;
  const u = unidadeDaCampanha(ativas);
  return Math.min(total, Math.round(total * (100 - Math.min(100, desconto)) / 100 / u) * u);
}

/** Quanto, em cobre, cada pagador paga. "recebe": proporcional ao que cada um leva (o desconto se reparte igual);
 *  "um": o primeiro pagador paga tudo; "igual": divisão igual na menor moeda; "manual": os valores digitados. */
export function parcelasEmCobre(linhas: readonly Precificada[], total: number, quemPaga: QuemPaga, pagadores: readonly string[],
  ativas: readonly ChaveMoeda[], manual: Readonly<Record<string, number>> = {}): { pagador: string; cobre: number }[] {
  const u = unidadeDaCampanha(ativas);
  if (quemPaga === "recebe") {
    const ids = [...new Set(linhas.filter(l => l.destino && subtotalDaLinha(l) > 0).map(l => l.destino))];
    const pesos = ids.map(id => linhas.reduce((s, l) => s + (l.destino === id ? subtotalDaLinha(l) : 0), 0));
    return ratearProporcional(total / u, pesos).map((v, i) => ({ pagador: ids[i], cobre: v * u }));
  }
  if (!pagadores.length) return [];
  if (quemPaga === "um") return [{ pagador: pagadores[0], cobre: total }];
  if (quemPaga === "igual") {
    const n = total / u, base = Math.floor(n / pagadores.length), resto = n % pagadores.length;
    return pagadores.map((pagador, i) => ({ pagador, cobre: (base + (i < resto ? 1 : 0)) * u }));
  }
  return pagadores.map(pagador => ({ pagador, cobre: manual[pagador] ?? 0 }));
}

/** Moedas usadas para escrever um valor: ouro, prata e cobre (electro e platina só se forem as únicas ativas). */
const moedasDeConta = (ativas: readonly ChaveMoeda[]) => {
  const comuns = ativas.filter(c => c === "gp" || c === "sp" || c === "cp");
  return [...MOEDAS].reverse().filter(m => (comuns.length ? comuns : ativas).includes(m.chave));
};
/** 268 PC → 2 PO 6 PP 8 PC. O que não couber exatamente fica na menor moeda de conta. */
export function emMoedas(cobre: number, ativas: readonly ChaveMoeda[]): { v: number; u: ChaveMoeda }[] {
  const ordem = moedasDeConta(ativas), saida: { v: number; u: ChaveMoeda }[] = [];
  let resto = cobre;
  for (const m of ordem) {
    const n = Math.floor(resto / m.valorEmCobre);
    if (n > 0) { saida.push({ v: n, u: m.chave }); resto -= n * m.valorEmCobre; }
  }
  if (resto > 0 && ordem.length) saida.push({ v: resto / ordem[ordem.length - 1].valorEmCobre, u: ordem[ordem.length - 1].chave });
  return saida;
}

/** O pedido de pagamento do servidor: uma entrada por pagador e moeda. */
export const pagamentosDoPedido = (parcelas: readonly { pagador: string; cobre: number }[], ativas: readonly ChaveMoeda[]): Pagamento[] =>
  parcelas.flatMap(p => emMoedas(p.cobre, ativas).map(m => ({ pagador: p.pagador, valor: m.v, moeda: m.u })));

/** Mesma regra de `private_ficha.pagar_na_campanha` (0067, ou 0073 com `trocoSemRaras`): paga na moeda pedida; faltando, usa as maiores primeiro e devolve
 *  o troco nas ativas, sem mexer nas moedas que não participam. `undefined` = moedas insuficientes. */
export function pagarNaCampanha(bolsa: Carteira, valor: number, moeda: ChaveMoeda, ativas: readonly ChaveMoeda[], trocoSemRaras = false): Carteira | undefined {
  if (!ativas.includes(moeda) || valor < 0) return undefined;
  const saida: Carteira = { ...bolsa };
  if (valor === 0) return saida;
  if ((saida[moeda] ?? 0) >= valor) { saida[moeda] = (saida[moeda] ?? 0) - valor; return saida; }
  const ordem = [...MOEDAS].reverse();
  let falta = valor * VALOR[moeda];
  for (const m of ordem) {
    if (!ativas.includes(m.chave)) continue;
    const usadas = Math.min(saida[m.chave] ?? 0, Math.floor(falta / m.valorEmCobre));
    if (!usadas) continue;
    saida[m.chave] = (saida[m.chave] ?? 0) - usadas;
    falta -= usadas * m.valorEmCobre;
    if (falta === 0) return saida;
  }
  let troco = -1;
  for (const m of MOEDAS) {
    if (!ativas.includes(m.chave) || !(saida[m.chave] ?? 0)) continue;
    saida[m.chave] = (saida[m.chave] ?? 0) - 1;
    troco = m.valorEmCobre - falta;
    break;
  }
  if (troco < 0) return undefined;
  // 0073: o troco sai primeiro em ouro, prata e cobre; electro e platina só se não houver outro jeito. Antes dela, todas as ativas.
  for (const usarRaras of trocoSemRaras ? [false, true] : [true]) {
    const tentativa = { ...saida };
    let resto = troco;
    for (const m of ordem) {
      if (resto === 0) break;
      if (!ativas.includes(m.chave) || (!usarRaras && (m.chave === "ep" || m.chave === "pp")) || resto < m.valorEmCobre) continue;
      tentativa[m.chave] = (tentativa[m.chave] ?? 0) + Math.floor(resto / m.valorEmCobre);
      resto %= m.valorEmCobre;
    }
    if (resto === 0) return tentativa;
  }
  return undefined;
}

/** A bolsa depois de todas as parcelas de um pagador, na ordem em que o servidor as aplica (por moeda, em ordem alfabética). */
export function bolsaDepois(bolsa: Carteira, pagamentos: readonly Pagamento[], ativas: readonly ChaveMoeda[], trocoSemRaras = false): Carteira | undefined {
  let atual: Carteira | undefined = bolsa;
  const porMoeda = new Map<ChaveMoeda, number>();
  for (const p of pagamentos) porMoeda.set(p.moeda, (porMoeda.get(p.moeda) ?? 0) + p.valor);
  for (const moeda of [...porMoeda.keys()].sort()) {
    atual = atual && pagarNaCampanha(atual, porMoeda.get(moeda)!, moeda, ativas, trocoSemRaras);
  }
  return atual;
}

/** Diferença entre duas bolsas: o que saiu e o que voltou de troco. */
export function movimentoDaBolsa(antes: Carteira, depois: Carteira) {
  const saiu: { v: number; u: ChaveMoeda }[] = [], troco: { v: number; u: ChaveMoeda }[] = [];
  for (const m of [...MOEDAS].reverse()) {
    const d = (antes[m.chave] ?? 0) - (depois[m.chave] ?? 0);
    if (d > 0) saiu.push({ v: d, u: m.chave }); else if (d < 0) troco.push({ v: -d, u: m.chave });
  }
  return { saiu, troco };
}

/** Moedas de uma bolsa, da maior para a menor, só as ativas e não zeradas. */
export const moedasDaBolsa = (b: Carteira, ativas: readonly ChaveMoeda[]) =>
  [...MOEDAS].reverse().flatMap(m => (ativas.includes(m.chave) && (b[m.chave] ?? 0) > 0 ? [{ v: b[m.chave]!, u: m.chave }] : []));
