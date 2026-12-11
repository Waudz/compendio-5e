// @vitest-environment jsdom
import { expect, it } from 'vitest';
import type { CharacterDraft } from '../rules/character-domain';
import { definirCatalogoDaCampanha } from '../catalogue/campanha';
import { exemplaresNovos, marcarAdquiridos, marcarVistos, nomesRecebidos, pedirInventario } from './recebidos';

const em = '2026-12-10T15:00:00.100Z';
const draft = { play: { historico: [
  { em, texto: 'Recebeu 1× {item} do mestre', itemId: 'torch' },
  { em: '2026-12-01T10:00:00.000Z', texto: 'Recebeu 1× {item} do mestre', itemId: 'longsword' },
  { em, texto: 'Usou {item}: +7 PV', itemId: 'potion-of-healing-common' },
  { em, texto: 'Recebeu cura de Lyra ({item}): +7 PV', itemId: 'potion-of-healing-common' },
] } } as unknown as CharacterDraft;

it('nomeia só o que chegou com o aviso', () => {
  expect(nomesRecebidos(draft, '2026-12-10T15:00:00.000Z')).toEqual(['Tocha']);
});

it('marca o último exemplar recebido; recebimentos de antes da mudança não voltam', () => {
  const inv = [{ id: 'a', itemId: 'torch' }, { id: 'b', itemId: 'longsword' }, { id: 'c', itemId: 'torch' }];
  expect([...exemplaresNovos(draft, inv)]).toEqual(['c']);
});

it('abre a ficha no Inventário sem perder o que ela lembrava', () => {
  sessionStorage.setItem('compendio5e:ficha:u:c:p', JSON.stringify({ aba: 'magias', vista: 'grade' }));
  pedirInventario('u:c:p');
  expect(JSON.parse(sessionStorage.getItem('compendio5e:ficha:u:c:p')!)).toMatchObject({ aba: 'inventario', vista: 'grade' });
});

it('item não identificado aparece só pelo nome que o jogador conhece; sem nome, nada de identificador', () => {
  const oculto = (id: string) => ({ play: { historico: [{ em, texto: 'Recebeu 1× {item} do mestre', itemId: id }] } }) as unknown as CharacterDraft;
  expect(nomesRecebidos(oculto('unid-sem-catalogo'), em)).toEqual([]);
  definirCatalogoDaCampanha([{ item: { id: 'unid-1', en: 'Unidentified', nome: 'Anel opaco', categoria: 'magico', raridade: 'mundano' }, mascara: true }], []);
  expect(nomesRecebidos(oculto('unid-1'), em)).toEqual(['Anel opaco']);
  definirCatalogoDaCampanha([], []);
});

it('na pilha que recebeu mais unidades também aparece a marca', () => {
  expect([...exemplaresNovos(draft, [{ id: 'pilha', itemId: 'torch' }])]).toEqual(['pilha']);
});

it('descartar o item novo não passa a marca para a pilha antiga', () => {
  const inventario = [{ id: 'antiga', itemId: 'torch', origin: 'starting' }];
  expect(exemplaresNovos(draft, inventario).size).toBe(0);
  const descartado = { play: { historico: [{ em, texto: 'Removido: Tocha', itemId: 'torch' }, { em, texto: 'Recebeu 1× {item} do mestre', itemId: 'torch' }] } } as unknown as CharacterDraft;
  expect(exemplaresNovos(descartado, [{ id: 'outra', itemId: 'torch', origin: 'acquired' }]).size).toBe(0);
});

it('o selo não expira; consultar tira, adicionar pela ficha marca e reduzir a quantidade não reativa', () => {
  const inv = [{ id: 'c', itemId: 'torch' }];
  const visto = marcarVistos(draft, inv, ['c']);
  expect(exemplaresNovos(visto, inv).size).toBe(0);
  expect(marcarVistos(visto, inv, ['c'])).toBe(visto);
  const antes = { play: {}, inventory: [{ id: 'x', itemId: 'rope', quantity: 2 }] } as unknown as CharacterDraft;
  const maisUm = marcarAdquiridos(antes, { ...antes, inventory: [...antes.inventory, { id: 'y', itemId: 'torch', quantity: 1, equipped: false, origin: 'acquired' }] });
  expect([...exemplaresNovos(maisUm, maisUm.inventory)]).toEqual(['y']);
  const menos = marcarAdquiridos(antes, { ...antes, inventory: [{ ...antes.inventory[0], quantity: 1 }] });
  expect(exemplaresNovos(menos, menos.inventory).size).toBe(0);
});
