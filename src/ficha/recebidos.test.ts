// @vitest-environment jsdom
import { expect, it } from 'vitest';
import type { CharacterDraft } from '../rules/character-domain';
import { definirCatalogoDaCampanha } from '../catalogue/campanha';
import { exemplaresNovos, nomesRecebidos, pedirInventario } from './recebidos';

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

it('marca o último exemplar recebido nas últimas 24 horas, não os antigos', () => {
  const inv = [{ id: 'a', itemId: 'torch' }, { id: 'b', itemId: 'longsword' }, { id: 'c', itemId: 'torch' }];
  expect([...exemplaresNovos(draft, inv, Date.parse(em) + 1000)]).toEqual(['c']);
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
  expect([...exemplaresNovos(draft, [{ id: 'pilha', itemId: 'torch' }], Date.parse(em) + 1000)]).toEqual(['pilha']);
});

it('descartar o item novo não passa a marca para a pilha antiga', () => {
  const inventario = [{ id: 'antiga', itemId: 'torch', origin: 'starting' }];
  expect(exemplaresNovos(draft, inventario, Date.parse(em) + 1000).size).toBe(0);
  const descartado = { play: { historico: [{ em, texto: 'Removido: Tocha', itemId: 'torch' }, { em, texto: 'Recebeu 1× {item} do mestre', itemId: 'torch' }] } } as unknown as CharacterDraft;
  expect(exemplaresNovos(descartado, [{ id: 'outra', itemId: 'torch', origin: 'acquired' }], Date.parse(em) + 1000).size).toBe(0);
});
