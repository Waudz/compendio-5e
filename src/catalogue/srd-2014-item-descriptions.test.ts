// Descrições dos itens: fonte única, íntegra, só de IDs existentes, e nunca visível num exemplar não identificado.
import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import textos from './data/srd-2014-item-descriptions.json';
import { definirCatalogoDaCampanha } from './campanha';
import { descricaoDoItem, itemFacts, srdItem, srdItemFile, srdItemsCatalogue } from './srd-2014-items';
import { descricaoDoExemplar } from '../itens/exemplar';

const descricoes = textos.descricoes as Record<string, string>;

describe('descrições do SRD 5.1', () => {
  afterEach(() => definirCatalogoDaCampanha([], []));
  it('cobrem todos os itens mágicos, só IDs do catálogo, com impressão conferida', () => {
    const itens = srdItemFile().items, ids = new Set(itens.map(i => i.id));
    expect(Object.keys(descricoes).filter(id => !ids.has(id))).toEqual([]);
    expect(itens.filter(i => i.raridade !== 'mundano' && !descricoes[i.id])).toEqual([]);
    expect(textos.count).toBe(498);
    expect(Object.keys(descricoes)).toHaveLength(textos.count);
    expect(textos.sha256).toBe(createHash('sha256').update(JSON.stringify(textos.descricoes)).digest('hex'));
  });
  it('é o texto das consultas; sem texto próprio, vale o resumo estruturado', () => {
    expect(descricaoDoExemplar({ id: 'a', itemId: 'sword-of-sharpness', quantity: 1 })).toMatch(/decepa um membro/);
    expect(srdItemsCatalogue().definitions.find(d => d.ref.id === 'rope-hempen-50-feet')!.description).toMatch(/CD 17/);
    // o texto editorial substitui o resumo; os números continuam nos atributos
    expect(descricaoDoItem(srdItem('longsword')!)).toMatch(/lâmina/);
    expect(new Map(itemFacts(srdItem('longsword')!)).get('Dano')).toMatch(/1d8/);
  });
  it('não identificado não revela o efeito; descrição própria da mesa e do exemplar são preservadas', () => {
    definirCatalogoDaCampanha([{ item: { id: 'unid-1', en: 'Unidentified', nome: 'Espada', categoria: 'arma', raridade: 'mundano' }, descricao: 'Sem identificação.', mascara: true }], []);
    expect(descricaoDoExemplar({ id: 'a', itemId: 'unid-1', quantity: 1 })).toBe('Sem identificação.');
    expect(descricaoDoExemplar({ id: 'b', itemId: 'bag-of-holding', quantity: 1, description: 'Bordada com um corvo.' })).toContain('Bordada com um corvo.');
  });
});
