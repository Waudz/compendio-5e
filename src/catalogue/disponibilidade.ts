// POLÍTICA de disponibilidade: o que o jogador pode pôr no próprio inventário. Desde a 0028 (DEC de itens, 04/12/2026), todo item do
// catálogo oficial, mágico ou mundano. Criações da campanha continuam só por entrega do mestre. A mesma lista vale no banco
// (`private_ficha.itens_livres`); `supabase/ficha-regras.test.ts` falha se as duas divergirem.
import { ehDoCompendio } from "./itensDoCompendio";
import { srdItemPadrao } from "./srd-2014-items";

/** Itens do equipamento de origem que não são linhas do catálogo (`grantBackground2014`). */
export const ITENS_DE_ORIGEM: readonly string[] = ["background-prayer-book", "background-incense", "background-vestments", "background-trinket"];

export function jogadorPodeAdicionar(itemId: string): boolean {
  // os itens acrescentados pelo Compêndio chegam ao jogador como exemplar próprio, não pelo ID (ver `itensDoCompendio`)
  return ITENS_DE_ORIGEM.includes(itemId) || (!!srdItemPadrao(itemId) && !ehDoCompendio(itemId));
}
/** Item com raridade: a adição pelo jogador depende da 0028 no banco. */
export const itemComRaridade = (itemId: string) => { const d = srdItemPadrao(itemId); return !!d && d.raridade !== "mundano"; };
