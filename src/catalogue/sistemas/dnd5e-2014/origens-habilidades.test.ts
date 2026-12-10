import { expect, it } from 'vitest';
import dados from '../../../criador/data/character-2014.json';
import { origemDaHabilidade } from './origens-habilidades';

it('toda habilidade do catálogo tem origem, inclusive nomes repetidos entre classes', () => {
  const sem = dados.features.filter(f => !origemDaHabilidade(f.id)).map(f => f.id);
  expect(sem).toEqual([]);
  expect(origemDaHabilidade('srd51:feature/rage')?.texto).toBe('Bárbaro · Nível 1');
  expect(origemDaHabilidade('srd51:feature/frenzy')?.texto).toMatch(/^Bárbaro · .+ · Nível 3$/);
});
