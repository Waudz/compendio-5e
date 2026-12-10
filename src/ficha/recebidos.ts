// Itens que outra pessoa pôs na ficha: o histórico já registra "Recebeu …" com o item e o horário (migrações 0014+).
// Daí saem o nome no aviso, a marca "Novo" no inventário e a abertura da ficha direto no Inventário.
import type { CharacterDraft } from "../rules/character-domain";
import { srdItem } from "../catalogue/srd-2014-items";
import { lerEstadoJogo } from "./estadoJogo";

const recebimentos = (draft: CharacterDraft) => lerEstadoJogo(draft).historico.filter(m => m.itemId && m.texto.startsWith("Recebeu"));

/** Nomes (os aparentes, se o item for oculto) recebidos a partir do aviso; uma entrega com várias linhas gera um aviso só. */
export function nomesRecebidos(draft: CharacterDraft, avisoEm: string): string[] {
  const t = Date.parse(avisoEm);
  const nomes = recebimentos(draft).filter(m => { const d = Date.parse(m.em) - t; return d >= -5000 && d <= 125000; }).map(m => srdItem(m.itemId!)?.nome ?? "item");
  return [...new Set(nomes)].reverse();
}

/** Exemplares recebidos nas últimas 24 horas. O banco acrescenta no fim do inventário, então vale o último de cada item. */
export function exemplaresNovos(draft: CharacterDraft, inventario: readonly { id: string; itemId: string }[], agora = Date.now()): Set<string> {
  const novos = new Set<string>();
  for (const m of recebimentos(draft)) {
    if (!(agora - Date.parse(m.em) < 86_400_000)) continue;
    const alvo = [...inventario].reverse().find(i => i.itemId === m.itemId && !novos.has(i.id));
    if (alvo) novos.add(alvo.id);
  }
  return novos;
}

export const EVENTO_ABA_DA_FICHA = "compendio:aba-da-ficha";
/** A ficha lembra a aba nesta sessão: grava antes de abrir e avisa a que já estiver aberta. */
export function pedirInventario(memoria: string): void {
  const chave = `compendio5e:ficha:${memoria}`;
  try {
    const antes = JSON.parse(sessionStorage.getItem(chave) ?? "null") as object | null;
    sessionStorage.setItem(chave, JSON.stringify({ rolagem: {}, ...antes, aba: "inventario" }));
  } catch { /* sem armazenamento: só o evento */ }
  window.dispatchEvent(new CustomEvent(EVENTO_ABA_DA_FICHA, { detail: chave }));
}
