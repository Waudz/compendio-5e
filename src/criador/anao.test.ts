import { describe, expect, it } from 'vitest';
import { choices2014 } from './regras-2014';
import type { CharacterDraft } from '../rules/character-domain';

describe('anão', () => {
  it('pede a ferramenta de artesão uma única vez', () => {
    for (const raceId of ['dwarf', 'mountain-dwarf']) {
      const escolhas = choices2014({ id: 'a', name: 'Anã', ruleset: '5e-2014', catalogueVersion: 'character-srd-2014-v2', baseAbilities: { str: 14, dex: 13, con: 14, int: 10, wis: 12, cha: 8 }, raceId, backgroundId: 'acolyte', classId: 'fighter', level: 1, decisions: [], inventory: [], currentHp: 7, temporaryHp: 0, spentResources: {} } as CharacterDraft);
      expect(escolhas.filter(c => c.options.some(o => o.id === 'tool:smiths-tools') && /an[õã]/i.test(c.name))).toHaveLength(1);
    }
  });
});
