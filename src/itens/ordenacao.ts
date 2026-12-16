/** Ordenação de qualquer inventário. Só usa o que quem lê já enxerga: item não identificado não revela valor nem raridade. */
import { useState } from 'react';
import { CATEGORIAS_DA_MESA, categoriaDaMesa } from '../catalogue/categorias-de-item';
import { raridades } from '../catalogue/item-schema';
import { idDasRegras, srdItem } from '../catalogue/srd-2014-items';
import { pesoDoExemplar, raridadeVisivel, valorDoExemplar, type ItemDoInventario } from './exemplar';

export type OrdemInv = 'aquisicao' | 'novos' | 'equipados' | 'nome' | 'raridade' | 'categoria' | 'quantidade' | 'valor' | 'valor-total' | 'peso' | 'peso-total';
export const ORDENS_DO_INVENTARIO: { value: OrdemInv; label: string }[] = [
  { value: 'aquisicao', label: 'Ordem de aquisição' }, { value: 'novos', label: 'Novos primeiro' }, { value: 'equipados', label: 'Equipados primeiro' },
  { value: 'nome', label: 'Nome' }, { value: 'raridade', label: 'Raridade' }, { value: 'categoria', label: 'Categoria' }, { value: 'quantidade', label: 'Quantidade' },
  { value: 'valor', label: 'Valor unitário' }, { value: 'valor-total', label: 'Valor total' }, { value: 'peso', label: 'Peso unitário' }, { value: 'peso-total', label: 'Peso total' },
];

const EM_COBRE = { cp: 1, sp: 10, ep: 50, gp: 100, pp: 1000 } as const;
export const precoEmCobre = (p?: { v: number; u: keyof typeof EM_COBRE } | null): number | undefined => (p ? p.v * EM_COBRE[p.u] : undefined);
const valorEmCobreDe = (i: ItemDoInventario) => { const v = valorDoExemplar(i); return v ? v.v * EM_COBRE[v.u] : 0; };
const raridadeDe = (i: ItemDoInventario) => { const r = raridadeVisivel(i); return r ? raridades.indexOf(r as (typeof raridades)[number]) : 0; };
const categoriaDe = (i: ItemDoInventario) => (CATEGORIAS_DA_MESA as readonly string[]).indexOf(categoriaDaMesa(i.proprio ? { categoria: i.proprio.categoria as never } : srdItem(idDasRegras(i)) ?? { categoria: 'outro' }));

/** Ordena sem alterar a lista; empate fica por nome e, depois, na ordem de aquisição. */
export function ordenarItens<T extends ItemDoInventario>(itens: readonly T[], ordem: OrdemInv, o: { nome: (i: T) => string; novo?: (i: T) => boolean; /** Valor unitário em cobre quando não é o do catálogo (preço do comércio). Sem valor, vale o do catálogo. */ valor?: (i: T) => number | undefined }): T[] {
  if (ordem === 'aquisicao') return [...itens];
  const peso = (i: T) => pesoDoExemplar(i) ?? 0, valor = (i: T) => o.valor?.(i) ?? valorEmCobreDe(i);
  const chave: Record<Exclude<OrdemInv, 'aquisicao' | 'nome'>, (i: T) => number> = {
    novos: i => (o.novo?.(i) ? 0 : 1), equipados: i => (i.equipped ? 0 : 1), raridade: i => -raridadeDe(i), categoria: categoriaDe, quantidade: i => -i.quantity,
    valor: i => -valor(i), 'valor-total': i => -valor(i) * i.quantity, peso: i => -peso(i), 'peso-total': i => -peso(i) * i.quantity,
  };
  const porNome = (a: T, b: T) => o.nome(a).localeCompare(o.nome(b), 'pt-BR');
  return [...itens].sort(ordem === 'nome' ? porNome : (a, b) => chave[ordem](a) - chave[ordem](b) || porNome(a, b));
}

const CHAVE = (onde: string) => `compendio:ordem-inventario:${onde}`;
/** Preferência de ordem lembrada neste aparelho, por tipo de inventário. */
export function useOrdemDoInventario(onde: string): [OrdemInv, (v: OrdemInv) => void] {
  const [ordem, setOrdem] = useState<OrdemInv>(() => {
    const v = typeof localStorage === 'undefined' ? null : localStorage.getItem(CHAVE(onde));
    return ORDENS_DO_INVENTARIO.some(o => o.value === v) ? v as OrdemInv : 'aquisicao';
  });
  return [ordem, v => { setOrdem(v); try { localStorage.setItem(CHAVE(onde), v); } catch { /* sem armazenamento: vale só nesta sessão */ } }];
}
