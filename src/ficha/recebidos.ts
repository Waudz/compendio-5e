// Itens que outra pessoa pôs na ficha: o histórico já registra "Recebeu …" com o item e o horário (migrações 0014+).
// Daí saem o nome no aviso, a marca "Novo" no inventário e a abertura da ficha direto no Inventário.
import type { CharacterDraft } from "../rules/character-domain";
import { srdItem } from "../catalogue/srd-2014-items";
import { lerEstadoJogo } from "./estadoJogo";

const ehRecebimento = (texto: string) => /^(Recebeu|Comprou) \d+× \{item\}/.test(texto);   // cura e moedas também dizem "Recebeu"
const recebimentos = (draft: CharacterDraft) => lerEstadoJogo(draft).historico.filter(m => m.itemId && ehRecebimento(m.texto));

/** Nomes (os aparentes, se o item for oculto) recebidos a partir do aviso; uma entrega com várias linhas gera um aviso só. */
export function nomesRecebidos(draft: CharacterDraft, avisoEm: string): string[] {
  const t = Date.parse(avisoEm);
  const nomes = recebimentos(draft).filter(m => { const d = Date.parse(m.em) - t; return d >= -5000 && d <= 125000; }).flatMap(m => srdItem(m.itemId!)?.nome ?? []);   // sem nome conhecido, nada: nunca o identificador
  return [...new Set(nomes)].reverse();
}

/** Exemplares recebidos nas últimas 24 horas. O banco acrescenta no fim do inventário, então vale o último adquirido de cada item
 *  (o equipamento inicial nunca é novidade). Descartar o que era novo deixa "Removido:" com o item, que anula o recebimento. */
export function exemplaresNovos(draft: CharacterDraft, inventario: readonly { id: string; itemId: string; origin?: string }[], agora = Date.now()): Set<string> {
  const novos = new Set<string>(), descartados = new Map<string, number>();
  for (const m of lerEstadoJogo(draft).historico) {   // do mais recente para o mais antigo
    if (!m.itemId) continue;
    if (m.texto.startsWith("Removido:")) { descartados.set(m.itemId, (descartados.get(m.itemId) ?? 0) + 1); continue; }
    if (!ehRecebimento(m.texto) || !(agora - Date.parse(m.em) < 86_400_000)) continue;
    const anulados = descartados.get(m.itemId) ?? 0;
    if (anulados) { descartados.set(m.itemId, anulados - 1); continue; }
    const alvo = [...inventario].reverse().find(i => i.itemId === m.itemId && i.origin !== "starting" && !novos.has(i.id));
    if (alvo) novos.add(alvo.id);
  }
  return novos;
}

export const EVENTO_ABA_DA_FICHA = "compendio:aba-da-ficha";
let pedido = 0;
/** Um toque no aviso rola até o item; o pedido vale por pouco tempo (a ficha pode ainda estar carregando). */
export const rolagemPedida = () => Date.now() - pedido < 15_000;
export const rolagemFeita = () => { pedido = 0; };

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
