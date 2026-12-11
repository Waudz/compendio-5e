/** "Salvar também no catálogo da campanha": transforma o item criado no formulário curto numa definição da campanha (nunca no
 *  catálogo de referência). Quem chama grava o exemplar em seguida e usa `desfazer` se não conseguir, para não sobrar definição solta. */
import { normalizar } from "../catalogue/nucleo/busca";
import { itensDaCampanha } from "../catalogue/campanha";
import type { SrdItem } from "../catalogue/item-schema";
import type { CodexApi } from "../compendio/conhecimento";
import { novoIdPersonalizado, secoesDaDefinicao, type Definicao } from "../compendio/definicoes";
import type { ItemPessoalPronto } from "./ItemPessoal";

/** Armas e armaduras do catálogo exigem dano ou CA, que o formulário curto não pede. */
export const cabeNoCatalogo = (categoria: string) => categoria !== "arma" && categoria !== "armadura";
export const jaNoCatalogo = (nome: string) => itensDaCampanha().some(x => !x.mascara && normalizar(x.item.nome) === normalizar(nome.trim()));

export function definicaoDoProprio(pronto: ItemPessoalPronto, id = novoIdPersonalizado()): Definicao & { kind: "item" } {
  const p = pronto.proprio!, nome = pronto.customName!.trim();
  const categoria = (p.categoria === "outro" ? "equipamento" : p.categoria) as SrdItem["categoria"];
  // o catálogo guarda PC, PP ou PO: electro e platina são convertidos sem perda
  const v = p.valor, custo = !v ? undefined : v.u === "ep" ? { v: v.v * 5, u: "sp" as const } : v.u === "pp" ? { v: v.v * 10, u: "gp" as const } : { v: v.v, u: v.u };
  const item: SrdItem = { id, en: "Custom", nome, categoria, raridade: pronto.raridade ?? (["pocao", "pergaminho", "magico"].includes(categoria) ? "common" : "mundano"), ...(pronto.sintonia ? { sintonia: true } : {}),
    ...(p.peso != null ? { peso: p.peso } : {}), ...(custo ? { custo } : {}) };
  const descricao = [typeof pronto.description === "string" ? pronto.description : "", pronto.efeitos ? "Efeitos: " + pronto.efeitos : ""].filter(Boolean).join("\n\n");
  return { kind: "item", id, nome, item, ...(descricao ? { descricao } : {}) };
}

export async function salvarNoCatalogo(api: CodexApi, cid: string, pronto: ItemPessoalPronto) {
  const d = definicaoDoProprio(pronto), secoes = secoesDaDefinicao(d);
  const versao = await api.saveDefinition!(cid, { kind: "item", definitionId: d.id, version: 0, data: { definition: d.item, ...(d.descricao ? { descricao: d.descricao } : {}) } }, secoes);
  const desfazer = () => api.removeDefinition!(cid, "item", d.id, versao).catch(() => undefined);
  try {
    const imagem = pronto.proprio!.imagem;
    const imageId = imagem && api.adicionarImagemDeItem ? await api.adicionarImagemDeItem(cid, d.id, d.nome, imagem, true) : undefined;
    return { id: d.id, nome: d.nome, imageId, desfazer };
  } catch (e) { await desfazer(); throw e; }
}
