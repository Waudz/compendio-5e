import { expect, it } from 'vitest';
import { soNoAparelho } from './Encontros';
import { lerEncontros } from './combate';

it('envia só os encontros do aparelho que faltam na campanha e ignora dados ilegíveis', () => {
  const bruto = JSON.stringify([{ id: 'a', nome: 'Emboscada', participantes: [] }, { id: 'b', nome: 'Ninho', participantes: [] }]);
  const todos = lerEncontros(bruto);
  expect(todos.map(e => e.id)).toEqual(['a', 'b']);
  expect(soNoAparelho(bruto, [todos[0]]).map(e => e.id)).toEqual(['b']);
  expect(soNoAparelho(bruto, todos)).toEqual([]);
  expect(soNoAparelho('{', [])).toEqual([]);
});
