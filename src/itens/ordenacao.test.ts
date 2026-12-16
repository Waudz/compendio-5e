import { describe, expect, it } from 'vitest';
import { ordenarItens, precoEmCobre } from './ordenacao';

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
  it('valor unitário usa o preço do comércio, em qualquer moeda, e empata por nome', () => {
    const preco: Record<string, number | undefined> = { a: precoEmCobre({ v: 5, u: 'gp' }), b: precoEmCobre({ v: 50, u: 'sp' }), c: precoEmCobre({ v: 500, u: 'cp' }) };
    // a = 500 cp, b = 500 cp, c = 500 cp: tudo empata e fica por nome (c, b, a)
    expect(ordenarItens(itens, 'valor', { nome: i => i.id === 'a' ? 'Zeta' : i.id === 'b' ? 'Beta' : 'Alfa', valor: i => preco[i.id] }).map(i => i.id).join('')).toBe('cba');
    preco.a = precoEmCobre({ v: 1, u: 'pp' }); preco.b = precoEmCobre({ v: 2, u: 'gp' });   // 1000, 200, 500
    expect(ordenarItens(itens, 'valor', { nome: i => i.id, valor: i => preco[i.id] }).map(i => i.id).join('')).toBe('acb');
    expect(ordenarItens(itens, 'valor-total', { nome: i => i.id, valor: i => preco[i.id] }).length).toBe(3);
  });
});
