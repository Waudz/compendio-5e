// Munição da arma: a flecha, o virote, a bala ou a agulha certa da arma, achada no inventário do personagem.
import type { CharacterDraft, InventoryEntry } from "../rules/character-domain";

/** Item de munição que cada arma de disparo usa (2014). */
export function municaoDaArma(armaId: string): string | null {
  if (/(shortbow|longbow)$/.test(armaId)) return "arrow";
  if (/crossbow/.test(armaId)) return "crossbow-bolt";
  if (/sling$/.test(armaId)) return "sling-bullet";
  if (/blowgun$/.test(armaId)) return "blowgun-needle";
  return null;
}

/** Exemplares da munição da arma no inventário; a quantidade é a soma deles. */
export function municaoNoInventario(draft: Pick<CharacterDraft, "inventory">, armaId: string): { itemId: string; entradas: InventoryEntry[]; total: number } | null {
  const itemId = municaoDaArma(armaId);
  if (!itemId) return null;
  const entradas = (draft.inventory ?? []).filter(i => i.itemId === itemId && !i.objectId);
  return { itemId, entradas, total: entradas.reduce((s, i) => s + i.quantity, 0) };
}
