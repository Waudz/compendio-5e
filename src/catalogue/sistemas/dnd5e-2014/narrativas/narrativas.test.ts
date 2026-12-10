import { describe, expect, it } from 'vitest';
import monstros from '../data/monstros.json';
import { carregarNarrativas } from './index';

describe('textos narrativos do Bestiário', () => {
  it('apontam para criaturas e capacidades que existem, sem valores de regra', async () => {
    const lotes = await carregarNarrativas();
    const catalogo = new Map((monstros as unknown as { itens: { id: string; tracos: { n: string }[]; acoes: { n: string }[] }[] }).itens.map(m => [m.id, m]));
    expect(Object.keys(lotes).length).toBeGreaterThan(0);
    for (const [id, n] of Object.entries(lotes)) {
      const m = catalogo.get(id);
      expect(m, id).toBeTruthy();
      const nomes = new Set([...m!.tracos, ...m!.acoes].map(h => h.n));
      for (const h of Object.keys(n.habilidades ?? {})) expect(nomes.has(h), `${id}: ${h}`).toBe(true);
      expect(JSON.stringify(n), id).not.toMatch(/\d/);
    }
  });
});
