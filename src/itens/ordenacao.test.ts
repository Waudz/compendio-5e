import { describe, expect, it } from 'vitest';
import { ordenarItens } from './ordenacao';

const itens = [
  { id: 'a', itemId: 'rope-hempen-50-feet', quantity: 1 },
  { id: 'b', itemId: 'plate-armor', quantity: 1, equipped: true },
  { id: 'c', itemId: 'dagger', quantity: 5 },
];
const nomes: Record<string, string> = { a: 'Corda', b: 'Armadura de placas', c: 'Adaga' };
const ids = (ordem: Parameters<typeof ordenarItens>[1]) => ordenarItens(itens, ordem, { nome: i => nomes[i.id]!, novo: i => i.id === 'c' }).map(i => i.id).join('');

describe('ordenação do inventário', () => {
  it('mantém a ordem de aquisição por padrão e não altera a lista', () => {
    expect(ids('aquisicao')).toBe('abc');
    ids('nome');
    expect(itens.map(i => i.id).join('')).toBe('abc');
  });
  it('ordena por nome, equipados, novos, quantidade, valor e peso totais', () => {
    expect(ids('nome')).toBe('cba');
    expect(ids('equipados')[0]).toBe('b');
    expect(ids('novos')[0]).toBe('c');
    expect(ids('quantidade')[0]).toBe('c');
    expect(ids('valor-total')[0]).toBe('b');
    expect(ids('peso-total')[0]).toBe('b');
  });
});
