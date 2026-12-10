/** Níveis de conhecimento: atalhos do mestre sobre a lista de informações liberadas. Quem decide o que o jogador recebe é essa
 *  lista, aplicada no servidor; o nome do nível nunca chega a ele. */
import { gruposDeChaves } from './chaves';
import type { CodexCategoria, Conhecimento } from './conhecimento';

export type Nivel = 'desconhecido' | 'rumor' | 'identificado' | 'conhecido' | 'descoberta';
export const NOMES_NIVEL: Record<Nivel, string> = { desconhecido: 'Desconhecido', rumor: 'Rumor', identificado: 'Identificado', conhecido: 'Conhecido', descoberta: 'Descoberta' };
/** Descobertas (e páginas de item) têm só dois estados. */
export const ehDescoberta = (c: CodexCategoria) => c === 'discovery' || c === 'item';
export const niveisDe = (c: CodexCategoria): Nivel[] => ehDescoberta(c) ? ['desconhecido', 'descoberta'] : ['desconhecido', 'rumor', 'identificado', 'conhecido'];
export const rotuloDoNivel = (n: Nivel, c: CodexCategoria) => ehDescoberta(c) && n === 'desconhecido' ? 'Não descoberta' : NOMES_NIVEL[n];

/** Registros antigos não têm nível guardado: ele é deduzido do que já está liberado, sem alterar nada. */
export function nivelDe(e: Pick<Conhecimento, 'category' | 'visible' | 'revealed' | 'knowledgeLevel'>): Nivel {
  if (!e.visible) return 'desconhecido';
  if (ehDescoberta(e.category)) return 'descoberta';
  if (e.knowledgeLevel) return e.knowledgeLevel;
  const r = e.revealed ?? [];
  return r.includes('name') ? (r.includes('image') ? 'conhecido' : 'identificado') : 'rumor';
}

const AMPLOS: Partial<Record<CodexCategoria, string[]>> = {
  npc: ['race', 'occupation', 'birthplace', 'residence'], location: ['type', 'region'], organization: ['type', 'headquarters'], monster: ['classification'],
};
/** Ponto de partida de cada nível, só com o que tem conteúdo. Nunca inclui observações privadas, ficha técnica, posse,
 *  estado vital nem vínculos: cada um desses é uma escolha do mestre. */
export function presetDe(nivel: Nivel, e: Conhecimento): string[] {
  const disponiveis = new Set(gruposDeChaves(e).flatMap(g => g.chaves.map(c => c.k)));
  const so = (ks: string[]) => ks.filter(k => disponiveis.has(k));
  const criatura = e.category === 'monster';
  if (nivel === 'desconhecido') return [];
  // o nome conhecido, quando preenchido, é o nome autorizado; senão a alcunha identifica o rumor
  if (nivel === 'rumor') return [...so([disponiveis.has('knownName') ? 'knownName' : 'nickname']), ...so(['rumor'])];
  if (nivel === 'identificado') return so(['name', 'nickname', 'description', ...(criatura ? ['image'] : [])]);
  // a criatura "conhecida" inclui os blocos da ficha de jogo (0049)
  if (nivel === 'conhecido') return so(['name', 'nickname', 'image', 'description', 'history', ...(AMPLOS[e.category] ?? []), ...(criatura ? [...disponiveis].filter(k => k.startsWith('sheet:bloco-')) : [])]);
  return so(['name', 'nickname', 'image', 'description', 'history', 'type', 'origin', 'context', 'purpose']);
}

const NEUTROS: Record<CodexCategoria, string> = { npc: 'Pessoa desconhecida', location: 'Local desconhecido', organization: 'Organização desconhecida', monster: 'Criatura desconhecida', discovery: 'Descoberta sem nome', item: 'Descoberta sem nome' };
/** A mesma regra do servidor (codex_public_title): nome, nome conhecido, alcunha ou um título neutro. */
export function tituloAutorizado(e: Pick<Conhecimento, 'category' | 'title' | 'fields'>, liberadas: readonly string[]): string {
  if (liberadas.includes('name')) return e.title;
  for (const k of ['knownName', 'nickname']) if (liberadas.includes(k) && e.fields?.[k]?.trim()) return e.fields[k]!.trim();
  return NEUTROS[e.category];
}
