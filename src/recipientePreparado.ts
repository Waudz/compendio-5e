// O recipiente preparado de um encontro (`Recipiente`, itens de loot) visto como o depósito do inventário compartilhado e de volta.
// Os dados continuam no encontro; só a apresentação (moedas, busca, filtros, lista/grade, cartões e menus) é a mesma dos demais recipientes.
import { novoId } from "./combate";
import { ROTULO_MOEDA, type ItemLoot, type Moeda, type Recipiente } from "./loot";
import type { Deposito } from "./npc/Comercio";
import type { ItemDeNpc } from "./npc/InventarioNpc";
import { srdItem } from "./catalogue/srd-2014-items";

const MOEDAS_DO_LOOT: Moeda[] = ["cp", "sp", "ep", "gp", "pp"];

export function depositoDoPreparado(r: Pick<Recipiente, "id" | "nome" | "itens">): Deposito {
  const coins: Deposito["coins"] = {};
  for (const i of r.itens) if (i.moeda) coins[i.moeda] = (coins[i.moeda] ?? 0) + i.quantidade;
  const items: ItemDeNpc[] = r.itens.filter(i => !i.moeda).map(i => ({
    id: i.id, itemId: i.itemId ?? "", quantity: i.quantidade, origin: "acquired", equipped: false,
    ...(i.baseItemId ? { baseItemId: i.baseItemId } : {}), ...(i.imageId ? { imageId: i.imageId } : {}),
    ...(!i.itemId || i.descobertaId ? { customName: i.nome } : i.apelido ? { customName: i.apelido } : {}), ...(i.descricao ? { description: i.descricao } : {}),
  }));
  return { id: r.id, noteId: null, name: r.nome, kind: "deposito", locationId: null, items, coins, prices: {}, version: 0 };
}

/** Aplica o que o inventário compartilhado alterou (quantidades, aparência, itens novos ou descartados, moedas) aos itens de loot. */
export function lootDoDeposito(atuais: ItemLoot[], items: ItemDeNpc[], coins: Deposito["coins"]): ItemLoot[] {
  const por = new Map(atuais.map(i => [i.id, i]));
  const itens: ItemLoot[] = items.map(n => {
    const antigo = por.get(n.id), { imageId: _a, baseItemId: _b, apelido: _c, descricao: _d, ...base } = antigo ?? ({} as Partial<ItemLoot>); void _a; void _b; void _c; void _d;
    const apelido = n.itemId && !antigo?.descobertaId ? n.customName : undefined;
    const nome = apelido ?? (antigo?.apelido ? srdItem(n.itemId)?.nome : antigo?.nome) ?? n.customName ?? srdItem(n.itemId)?.nome ?? n.itemId;
    return { ...base, ...(apelido ? { apelido } : {}), ...(n.description ? { descricao: n.description } : {}), id: n.id, nome, quantidade: n.quantity, ...(n.itemId ? { itemId: n.itemId } : {}), ...(n.baseItemId ? { baseItemId: n.baseItemId } : {}), ...(n.imageId ? { imageId: n.imageId } : {}) } as ItemLoot;
  });
  const moedas: ItemLoot[] = MOEDAS_DO_LOOT.flatMap(m => {
    const total = coins[m] ?? 0; if (total <= 0) return [];
    const anteriores=atuais.filter(i=>i.moeda===m);
    if(total===anteriores.reduce((n,i)=>n+i.quantidade,0))return anteriores;
    const existente = atuais.find(i => i.moeda === m);
    return [{ id: existente?.id ?? novoId(), moeda: m, nome: ROTULO_MOEDA[m], quantidade: total }];
  });
  return [...moedas, ...itens];
}
