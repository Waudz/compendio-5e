/** Busca de itens: sem acentos, no singular ou no plural, e também pela categoria ("comida", "joia", "poção"). */
import type { SrdItem } from '../catalogue/item-schema';
import { normalizar } from '../catalogue/nucleo/busca';

const singular = (p: string) => p
  .replace(/(oes|aes)$/, 'ao').replace(/eis$/, 'el').replace(/ais$/, 'al').replace(/ois$/, 'ol')
  .replace(/ns$/, 'm').replace(/(r|z)es$/, '$1').replace(/([aeiou])s$/, '$1');
const palavras = (t: string) => normalizar(t).split(/[^a-z0-9+]+/).filter(Boolean).map(singular);

const SINONIMOS: Partial<Record<SrdItem['categoria'], string>> = {
  alimento: 'comida alimento bebida mantimento',
  missao: 'item de missao chave',
  tesouro: 'objetos de valor pedra preciosa gema joia objeto de arte valor tesouro',
  mercadoria: 'mercadoria material comercio',
  'material-criatura': 'material criatura presa garra escama couro osso chifre glandula veneno parte componente',
  pocao: 'poção elixir',
  pergaminho: 'pergaminho magia',
  ferramenta: 'ferramenta instrumento',
};

/** Todas as palavras procuradas aparecem no nome, no nome em inglês ou nos termos da categoria do item. */
export function combinaComABusca(item: { nome: string; en?: string; categoria?: SrdItem['categoria'] }, texto: string): boolean {
  const procuradas = palavras(texto);
  if (!procuradas.length) return false;
  const alvo = palavras(`${item.nome} ${item.en ?? ''} ${item.categoria ? SINONIMOS[item.categoria] ?? '' : ''}`).join(' ');
  return procuradas.every(p => alvo.includes(p));
}
