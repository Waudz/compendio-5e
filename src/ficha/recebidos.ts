// Itens que outra pessoa pôs na ficha: o histórico já registra "Recebeu …" com o item e o horário (migrações 0014+).
// Daí saem o nome no aviso, a marca "Novo" no inventário e a abertura da ficha direto no Inventário.
import type { CharacterDraft } from "../rules/character-domain";
import { srdItem } from "../catalogue/srd-2014-items";
import { comEstado, lerEstadoJogo } from "./estadoJogo";

const ehRecebimento = (texto: string) => /^(Recebeu|Comprou) \d+× \{item\}/.test(texto);   // cura e moedas também dizem "Recebeu"
const recebimentos = (draft: CharacterDraft) => lerEstadoJogo(draft).historico.filter(m => m.itemId && ehRecebimento(m.texto));

/** Nomes (os aparentes, se o item for oculto) recebidos a partir do aviso; uma entrega com várias linhas gera um aviso só. */
export function nomesRecebidos(draft: CharacterDraft, avisoEm: string): string[] {
  const t = Date.parse(avisoEm);
  const nomes = recebimentos(draft).filter(m => { const d = Date.parse(m.em) - t; return d >= -5000 && d <= 125000; }).flatMap(m => srdItem(m.itemId!)?.nome ?? []);   // sem nome conhecido, nada: nunca o identificador
  return [...new Set(nomes)].reverse();
}

/** Recebimentos anteriores a esta data já tinham perdido o selo (ele durava 24 horas) e não voltam a aparecer. */
const DESDE = Date.parse("2026-12-09T00:00:00Z");
type Exemplar = { id: string; itemId: string; origin?: string };
const chaveDe = (m: { em: string; itemId?: string }) => `${m.em}|${m.itemId}`;

/** Qual exemplar cada recebimento do histórico trouxe. O banco acrescenta no fim do inventário, então vale o último adquirido de cada item
 *  (o equipamento inicial nunca é novidade). Descartar o que era novo deixa "Removido:" com o item, que anula o recebimento. */
function recebidosPorExemplar(draft: CharacterDraft, inventario: readonly Exemplar[]): Map<string, string[]> {
  const alvos = new Map<string, string[]>(), ocupados = new Set<string>(), descartados = new Map<string, number>();
  for (const m of lerEstadoJogo(draft).historico) {   // do mais recente para o mais antigo
    if (!m.itemId) continue;
    if (m.texto.startsWith("Removido:")) { descartados.set(m.itemId, (descartados.get(m.itemId) ?? 0) + 1); continue; }
    if (!ehRecebimento(m.texto) || !(Date.parse(m.em) >= DESDE)) continue;
    const anulados = descartados.get(m.itemId) ?? 0;
    if (anulados) { descartados.set(m.itemId, anulados - 1); continue; }
    const doItem = [...inventario].reverse().filter(i => i.itemId === m.itemId && i.origin !== "starting");
    const alvo = doItem.find(i => !ocupados.has(i.id)) ?? doItem[0];   // mais recebimentos que exemplares: empilharam
    if (alvo) { ocupados.add(alvo.id); alvos.set(alvo.id, [...(alvos.get(alvo.id) ?? []), chaveDe(m)]); }
  }
  return alvos;
}

/** Exemplares com o selo "Novo": recebidos ou adicionados e ainda não consultados. Não expira sozinho. */
export function exemplaresNovos(draft: CharacterDraft, inventario: readonly Exemplar[]): Set<string> {
  const e = lerEstadoJogo(draft), vistos = new Set(e.vistos);
  const novos = [...recebidosPorExemplar(draft, inventario)].filter(([, chaves]) => chaves.some(c => !vistos.has(c))).map(([id]) => id);
  const existentes = new Set(inventario.map(i => i.id));
  return new Set([...novos, ...[...e.novos].reverse().filter(id => existentes.has(id))]);
}

/** Tira o selo dos exemplares consultados. Sem nada a tirar, devolve o mesmo `draft`. */
export function marcarVistos(draft: CharacterDraft, inventario: readonly Exemplar[], ids: Iterable<string>): CharacterDraft {
  const e = lerEstadoJogo(draft), alvos = recebidosPorExemplar(draft, inventario), quais = new Set(ids);
  const chaves = [...quais].flatMap(id => alvos.get(id) ?? []).filter(c => !e.vistos.includes(c));
  const novos = e.novos.filter(id => !quais.has(id));
  return chaves.length || novos.length !== e.novos.length ? comEstado(draft, { vistos: [...e.vistos, ...chaves], novos }) : draft;
}

/** Marca como novos os exemplares que a ficha acabou de ganhar (item novo na lista ou pilha que aumentou). */
export function marcarAdquiridos(antes: CharacterDraft, depois: CharacterDraft): CharacterDraft {
  const quantos = new Map(antes.inventory.map(i => [i.id, i.quantity]));
  const ids = depois.inventory.filter(i => i.quantity > (quantos.get(i.id) ?? 0)).map(i => i.id);
  if (!ids.length) return depois;
  const e = lerEstadoJogo(depois);
  return comEstado(depois, { novos: [...e.novos.filter(id => !ids.includes(id)), ...ids] });
}

export const EVENTO_ABA_DA_FICHA = "compendio:aba-da-ficha";
let pedido = 0;
/** Um toque no aviso rola até o item; o pedido vale por pouco tempo (a ficha pode ainda estar carregando). */
export const rolagemPedida = () => Date.now() - pedido < 15_000;
export const rolagemFeita = () => { pedido = 0; };

let pedidoGrupo = 0;
/** O atalho "Inventário do grupo" abre a ficha no Inventário com a seção do grupo aberta. */
export const grupoPedido = () => Date.now() - pedidoGrupo < 15_000;
export function pedirGrupoNaFicha(memoria: string): void { pedidoGrupo = Date.now(); pedirInventario(memoria); }

/** A ficha lembra a aba nesta sessão: grava antes de abrir e avisa a que já estiver aberta. */
export function pedirInventario(memoria: string): void {
  const chave = `compendio5e:ficha:${memoria}`;
  try {
    const antes = JSON.parse(sessionStorage.getItem(chave) ?? "null") as object | null;
    // filtro limpo e sem a rolagem antiga, para o item recebido poder aparecer
    sessionStorage.setItem(chave, JSON.stringify({ ...antes, rolagem: {}, filtro: "todos", aba: "inventario" }));
  } catch { /* sem armazenamento: só o evento */ }
  pedido = Date.now();
  window.dispatchEvent(new CustomEvent(EVENTO_ABA_DA_FICHA, { detail: chave }));
}
