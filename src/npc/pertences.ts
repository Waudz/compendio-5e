// O que um NPC possui (itens e moedas) nunca pode sumir numa troca de ficha. Regras puras, iguais às da 0025.
import type { CharacterDraft } from "../rules/character-domain";
import type { InventarioDeNpc, ItemDeNpc } from "./InventarioNpc";

export type Pertences = Pick<InventarioDeNpc, "items" | "coins">;
const CHAVES = ["cp", "sp", "ep", "gp", "pp"] as const;

export function pertencesDaFicha(d: Pick<CharacterDraft, "inventory" | "currency">): Pertences {
  const coins: Pertences["coins"] = {};
  for (const k of CHAVES) { const v = Number(d.currency?.[k] ?? 0); if (v > 0) coins[k] = v; }
  return { items: (d.inventory ?? []).map(i => ({ id: i.id, itemId: i.itemId, quantity: i.quantity, equipped: !!i.equipped, origin: i.origin, ...(i.customName ? { customName: i.customName } : {}), ...(i.baseItemId ? { baseItemId: i.baseItemId } : {}), ...(i.objectId ? { objectId: i.objectId } : {}), ...(i.imageId ? { imageId: i.imageId } : {}) })), coins };
}
/** Moedas sozinhas também são pertences. */
export const temPertences = (p: Pertences) => p.items.length > 0 || CHAVES.some(k => (p.coins[k] ?? 0) > 0);
export function juntarPertences(a: Pertences, b: Pertences, novoId: () => string = () => crypto.randomUUID()): Pertences {
  const ids = new Set(a.items.map(i => i.id)), coins: Pertences["coins"] = {};
  for (const k of CHAVES) { const total = (a.coins[k] ?? 0) + (b.coins[k] ?? 0); if (total > 0) coins[k] = total; }
  return { items: [...a.items, ...b.items.map((i: ItemDeNpc) => (ids.has(i.id) ? { ...i, id: novoId() } : i))], coins };
}
export const RECUSA_SEM_INVENTARIO = "Esta ficha tem itens ou moedas. Sem a atualização 0025 do banco não há onde guardá-los, por isso a ficha não pode ser trocada nem removida. Entregue ou retire tudo antes, ou aguarde a atualização. Nada foi alterado.";
