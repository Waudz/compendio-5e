import { itensDaCampanha } from "../catalogue/campanha";
import { itensDoCatalogo } from "../catalogue/srd-2014-items";

const plano = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
/** Id do item (da campanha ou do catálogo) com exatamente este nome. */
export function itemPorNome(nome: string): string | undefined {
  const n = plano(nome);
  return itensDaCampanha().find(x => plano(x.item.nome) === n)?.item.id ?? itensDoCatalogo().find(i => plano(i.nome) === n)?.id;
}
