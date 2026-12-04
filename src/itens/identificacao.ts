/** Regras ÚNICAS de identificação, base mundana e bônus dos itens mágicos. Inventário, entrega, loot e cálculo da ficha usam estas
 *  funções; o catálogo guarda só `naoIdentificado` (nome neutro e base), sem duplicar registros. */
import type { SrdItem } from '../catalogue/item-schema';
import { srdItem, srdItemPadrao } from '../catalogue/srd-2014-items';
import { imagensDoCatalogo } from '../ficha/imagensCatalogo';
import type { Mascara } from '../compendio/conhecimento';

export const DESCRICAO_NAO_IDENTIFICADO = 'As propriedades mágicas deste item ainda não foram identificadas.';
export const ehItemMagico = (itemId: string) => { const d = srdItem(itemId); return !!d && d.raridade !== 'mundano'; };
export const apresentacaoNaoIdentificada = (itemId: string) => srdItemPadrao(itemId)?.naoIdentificado;
/** Bases que o item aceita na aquisição (vazio: base fixa ou nenhuma). */
export const basesEscolhiveis = (itemId: string): SrdItem[] => (apresentacaoNaoIdentificada(itemId)?.bases ?? []).map(id => srdItemPadrao(id)!).filter(Boolean)
  .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
/** A base do exemplar: a fixa do item ou a escolhida (só vale se for compatível). */
export function baseDoItem(itemId: string, escolhida?: string): string | undefined {
  const a = apresentacaoNaoIdentificada(itemId);
  if (a?.baseId) return a.baseId;
  return escolhida && a?.bases?.includes(escolhida) ? escolhida : undefined;
}
/** Falta escolher a base antes de adquirir? */
export const precisaDeBase = (itemId: string, escolhida?: string) => !!apresentacaoNaoIdentificada(itemId)?.bases && !baseDoItem(itemId, escolhida);

/** +1, +2 ou +3 de arma, armadura e munição: o que o motor aplica ao exemplar identificado. */
export const bonusMagico = (itemId: string): number => Number(/^(?:weapon|armor|shield|ammunition)-([123])$/.exec(srdItemPadrao(itemId)?.id ?? '')?.[1] ?? 0);
/** "Espada longa +1" para o genérico com base; nos demais, o nome do próprio item. */
export function nomeIdentificado(itemId: string, baseItemId?: string): string | undefined {
  const n = bonusMagico(itemId), base = n && baseItemId ? srdItem(baseItemId) : undefined;
  return base ? `${base.nome} +${n}` : srdItem(itemId)?.nome;
}
export const nomeNaoIdentificado = (itemId: string, escolhida?: string): string => {
  const base = baseDoItem(itemId, escolhida), a = apresentacaoNaoIdentificada(itemId);
  return (a?.bases && base ? srdItemPadrao(base)?.nome : a?.nome) ?? 'Item desconhecido';
};

/** A aparência que o jogador recebe: nome neutro, números só da base mundana e a imagem original (caminho opaco). Nunca nome,
 *  raridade ou efeitos. `comImagem` depende da 0028 no banco. */
export function mascaraDe(itemId: string, opcoes: { base?: string; nome?: string; descricao?: string; comImagem: boolean }): Mascara {
  const item = srdItem(itemId), baseId = baseDoItem(itemId, opcoes.base), base = baseId ? srdItemPadrao(baseId) : undefined;
  const peso = base?.peso ?? item?.peso, imagem = opcoes.comImagem ? imagensDoCatalogo(itemId) : undefined;
  const mecanica = base?.arma || base?.armadura ? base : undefined;
  return {
    nome: opcoes.nome?.trim() || nomeNaoIdentificado(itemId, opcoes.base), descricao: opcoes.descricao?.trim() || DESCRICAO_NAO_IDENTIFICADO,
    ...(peso != null ? { peso } : {}),
    ...(mecanica || imagem ? { base: {
      categoria: mecanica && ['arma', 'armadura', 'escudo'].includes(mecanica.categoria) ? mecanica.categoria : 'equipamento',
      ...(mecanica?.arma ? { arma: mecanica.arma } : {}), ...(mecanica?.armadura ? { armadura: mecanica.armadura } : {}), ...(imagem ? { imagem } : {}) } } : {}),
    ...(baseId ? { baseItemId: baseId } : {}),
  };
}
/** Entrega JÁ identificada de um item que tem base (0028): só a base viaja com o exemplar. */
export const somenteBase = (itemId: string, escolhida?: string): Mascara | null => {
  const baseItemId = baseDoItem(itemId, escolhida);
  return baseItemId ? { nome: srdItem(itemId)?.nome ?? itemId, identificado: true, baseItemId } : null;
};
