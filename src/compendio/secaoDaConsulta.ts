/** Item do menu lateral que corresponde a uma consulta aberta: um monstro é do Bestiário, não da Pesquisa. */
import type { TabSpec } from '../workspace';
import { categoriaDoRegistro, lerRegra } from './navegacao';

/** Categoria de cada registro já lido nesta sessão (o endereço de um registro só traz o id). */
const categorias = new Map<string, string>();
export const lembrarCategorias = (registros: readonly { id: string; category: string }[]) => { for (const r of registros) categorias.set(r.id, r.category); };

const daCategoria = (id: string) => (id === 'personagens' ? 'secao:personagens' : `categoria:${id}`);
export function secaoDaConsulta(s: Pick<TabSpec, 'kind' | 'ref'>): string {
  if (s.kind === 'monstro') return daCategoria('monstros');
  if (s.kind === 'npc' || s.kind === 'identidade') return daCategoria('personagens');
  if (s.kind === 'item') return daCategoria(s.ref.startsWith('monstro:') ? 'monstros' : 'itens');
  if (s.kind === 'magia') return daCategoria('magias');
  if (s.kind === 'regra') { const r = lerRegra(s.ref); return r ? daCategoria(r.category === 'bestiario' ? 'monstros' : r.category) : 'secao:compendio'; }
  const categoria = categorias.get(s.ref);
  return categoria ? daCategoria(categoriaDoRegistro(categoria)) : 'secao:compendio';
}
