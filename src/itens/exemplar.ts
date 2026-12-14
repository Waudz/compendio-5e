/** Como um exemplar de inventário é apresentado: imagem, peso, números e descrição saem SEMPRE do registro original (catálogo,
 *  definição da campanha ou aparência não identificada), com a base mundana completando o item mágico. Nada é copiado. */
import { itemDaCampanha } from '../catalogue/campanha';
import { exigeSintonia, idDasRegras, itemFacts, itemParaRegras, raridadeRotulo, srdItem, srdItemsCatalogue } from '../catalogue/srd-2014-items';
import { imagemDoItem } from '../ficha/imagensCatalogo';
import { descricaoSubstituta } from './personalizacao';
import { baseDoItem, bonusMagico } from './identificacao';
import { dadosDaArma } from '../ficha/regrasFicha';
import { rotuloDaCategoriaPropria, type DadosProprios } from './proprio';
import { MOEDAS } from '../moedas/moedas';

export type ItemDoInventario = { id: string; itemId: string; quantity: number; baseItemId?: string; equipped?: boolean; attuned?: boolean; objectId?: string; imageId?: string; customName?: unknown; description?: unknown; proprio?: DadosProprios; sintonia?: boolean; raridade?: string; efeitos?: string };
export const kg = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} kg`;
const baseDo = (i: { itemId: string; baseItemId?: string }) => i.baseItemId ?? baseDoItem(i.itemId);
export const imagemDoExemplar = (i: { itemId: string; baseItemId?: string }): string | null => { const base = baseDo(i); return imagemDoItem(i.itemId) ?? (base ? imagemDoItem(base) : null); };
export function pesoDoExemplar(i: { itemId: string; baseItemId?: string; proprio?: DadosProprios }): number | undefined {
  if (i.proprio) return i.proprio.peso;
  const base = baseDo(i);
  return srdItem(i.itemId)?.peso ?? srdItem(idDasRegras(i))?.peso ?? (base ? srdItem(base)?.peso : undefined);
}
/** Valor de referência de UMA unidade (o preço do comerciante é outra coisa). Item não identificado não revela valor. */
export function valorDoExemplar(i: { itemId: string; proprio?: DadosProprios }): { v: number; u: keyof typeof COBRE } | undefined {
  if (naoIdentificado(i)) return undefined;
  if (i.proprio) return i.proprio.valor as { v: number; u: keyof typeof COBRE } | undefined;
  const def = srdItem(i.itemId), custo = def?.custo;
  if (!custo) return undefined;
  if (!def.lote) return custo;
  // munição é vendida em lotes: o valor de uma unidade desce para a moeda menor
  const cobre = (custo.v * COBRE[custo.u]) / def.lote;
  return cobre >= 10 && cobre % 10 === 0 ? { v: cobre / 10, u: "sp" } : { v: cobre, u: "cp" };
}
const COBRE = { cp: 1, sp: 10, ep: 50, gp: 100, pp: 1000 } as const;
export const textoDoValor = (v: { v: number; u: string }, vezes = 1) => `${(Math.round(v.v * vezes * 100) / 100).toLocaleString("pt-BR")} ${MOEDAS.find(m => m.chave === v.u)?.sigla ?? v.u}`;
/** Raridade que pode colorir o nome: nada para item mundano ou ainda não identificado. */
export const raridadeVisivel = (i: { itemId: string; raridade?: string }): string | undefined => {
  const r = i.raridade ?? srdItem(i.itemId)?.raridade;
  return r && r !== "mundano" && !naoIdentificado(i) ? r : undefined;
};
export const naoIdentificado = (i: { itemId: string }) => i.itemId.startsWith("unid-") || !!itemDaCampanha(i.itemId)?.mascara;

/** Dano ou CA: o número que importa na mesa. */
export function efeitoDoExemplar(i: { itemId: string; baseItemId?: string }): string | null {
  const id = idDasRegras(i), d = srdItem(id); if (!d) return null;
  const arma = dadosDaArma(id);
  if (arma) return `${arma.dado}${arma.tipo ? ` ${arma.tipo}` : ''}`;
  if (d.armadura) return d.armadura.categoria === 'shield' ? `+${d.armadura.ca + (d.armadura.bonus ?? 0)} CA` : `CA ${d.armadura.ca + (d.armadura.bonus ?? 0)}${d.armadura.somaDes ? ` + Des${d.armadura.maxDes != null ? ` (máx. ${d.armadura.maxDes})` : ''}` : ''}`;
  return srdItem(i.itemId)?.cura ? `${srdItem(i.itemId)!.cura} PV` : null;
}

export function descricaoDoExemplar(i: ItemDoInventario): string {
  const daMesa = itemDaCampanha(i.itemId);
  if (naoIdentificado(i)) return daMesa?.descricao ?? '';
  const trocada = descricaoSubstituta(i.description);
  if (trocada != null) return trocada;
  const propria = typeof i.description === 'string' ? i.description : '';
  return [daMesa?.descricao ?? srdItemsCatalogue().definitions.find(d => d.ref.id === i.itemId)?.description ?? '', propria].filter(Boolean).join('\n\n');
}

/** Atributos de jogo, sem campo vazio nem repetido. Exemplar não identificado leva só o que é mundano. */
export function atributosDoExemplar(i: ItemDoInventario): [string, string][] {
  if (i.proprio) {
    const v = i.proprio.valor;
    return [['Categoria', rotuloDaCategoriaPropria(i.proprio.categoria)], ...(exigeSintonia(i) ? [['Requisito', 'Requer sintonização'] as [string, string]] : []), ...(v ? [['Valor', `${v.v.toLocaleString('pt-BR')} ${MOEDAS.find(m => m.chave === v.u)?.sigla ?? v.u} cada`] as [string, string]] : [])];
  }
  const proprio = srdItem(i.itemId), regras = itemParaRegras(i), oculto = naoIdentificado(i);
  if (!proprio || !regras) return [];
  const fatos: [string, string][] = [];
  const porRotulo = new Map(itemFacts(regras));
  if (!oculto) {
    fatos.push(['Categoria', new Map(itemFacts(proprio)).get('Categoria')!]);
    const raridade = raridadeVisivel(i);
    if (raridade) fatos.push(['Raridade', i.raridade ? raridadeRotulo(raridade as Parameters<typeof raridadeRotulo>[0]) : new Map(itemFacts(proprio)).get('Raridade')!]);
    if (exigeSintonia(i)) fatos.push(['Requisito', 'Requer sintonização']);
  }
  for (const [rotulo, valor] of porRotulo) if (!['Categoria', 'Raridade', 'Peso', 'Custo', 'Lote'].includes(rotulo)) fatos.push([rotulo, valor]);
  if (!oculto && bonusMagico(i.itemId)) fatos.push(['Bônus mágico', `+${bonusMagico(i.itemId)}`]);
  if (!oculto && !porRotulo.has('Cura') && proprio.cura) fatos.push(['Cura', proprio.cura]);
  return fatos;
}

/** Cada exemplar com estado próprio (não identificado, sintonizável, objeto único) é uma linha separada: nunca empilha. */
export const empilha = (i: ItemDoInventario) => !i.objectId && !i.attuned && !naoIdentificado(i) && !exigeSintonia(i);
