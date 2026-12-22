import { describe, expect, it } from 'vitest';
import { INGREDIENTES, TIPOS_DE_INGREDIENTE, ehIngrediente, tipoDeIngrediente } from './ingredientes';
import { itensDoCompendio, textosDoCompendio } from './itensDoCompendio';
import { itemSchema } from './item-schema';
import { descricaoDoItem, itensDoCatalogo } from './srd-2014-items';
import { TEXTOS_DOS_ITENS_DO_COMPENDIO } from './textosDosItensDoCompendio';

describe('ingredientes e textos do Compêndio', () => {
  it('têm identificador válido e único, tipo conhecido e nenhum número de regra no texto', () => {
    const ids = INGREDIENTES.map(i => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(INGREDIENTES.length).toBeGreaterThanOrEqual(45);
    for (const i of INGREDIENTES) {
      expect(i.tipo in TIPOS_DE_INGREDIENTE).toBe(true);
      expect(ehIngrediente(i.id)).toBe(true);
      expect(itemSchema.safeParse(itensDoCompendio.find(x => x.id === i.id)).success).toBe(true);
      expect(i.texto).not.toMatch(/\d+d\d+|\bCD\b/);
    }
  });
  it('não repetem identificador do catálogo SRD', () => {
    const todos = itensDoCatalogo().map(i => i.id);
    expect(new Set(todos).size).toBe(todos.length);
  });
  it('são mercadorias mundanas, sem preço inventado, e o tipo vem do subtipo', () => {
    const erva = itensDoCompendio.find(i => i.id === 'ingrediente-salvia')!;
    expect(erva.categoria).toBe('mercadoria');
    expect(erva.custo).toBeUndefined();
    expect(tipoDeIngrediente(erva)).toBe('erva');
    expect(tipoDeIngrediente({ subtipo: 'outra-coisa' })).toBeUndefined();
  });
  it('todo item do Compêndio tem texto próprio, menos venenos e materiais de criatura, que seguem o texto do grupo', () => {
    const sem = itensDoCompendio.filter(i => !TEXTOS_DOS_ITENS_DO_COMPENDIO[i.id] && !/^(veneno-|material-|ingrediente-)/.test(i.id) && !i.id.startsWith('gema-')).map(i => i.id);
    expect(sem).toEqual([]);
    expect(Object.keys(TEXTOS_DOS_ITENS_DO_COMPENDIO).filter(id => !itensDoCompendio.some(i => i.id === id))).toEqual([]);
    expect(descricaoDoItem(itensDoCompendio.find(i => i.id === 'ingrediente-enxofre')!)).toBe(textosDoCompendio['ingrediente-enxofre']);
  });
});
