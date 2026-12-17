/** Chaves de divulgação de um registro. Tudo nasce oculto; o servidor é quem aplica a lista na projeção do jogador. */
import { deBlocos } from '../registros';
import { CAMPOS, type Campo } from './campos';
import { ehConhecimento, ehHabilidade, TOPICOS } from './conhecimentoDaCriatura';
import type { Conhecimento } from './conhecimento';

export type Chave = { k: string; l: string };
export type GrupoChaves = { id: 'identidade' | 'descricao' | 'detalhes' | 'ficha' | 'posse' | 'ecologia' | 'caracteristicas' | 'habilidades'; titulo: string; chaves: Chave[] };

/** Só entra o que tem conteúdo: "Revelar tudo" nunca deixa um campo vazio pré-liberado para o que for escrito depois. */
/** Campos antigos de criatura que hoje são tópicos da enciclopédia. */
export const CAMPOS_EM_TOPICOS = TOPICOS.flatMap(t => t.campo ? [[t.campo, 'sheet:' + t.k] as const] : []);
function gruposDaCriatura(e: Conhecimento): GrupoChaves[] {
  const secoes = (e.sheet ?? []).filter(s => ehConhecimento(s.k)), tem = new Set(secoes.map(s => s.k));
  const topicos = (grupo: string) => TOPICOS.filter(t => t.grupo === grupo && tem.has(t.k)).map(t => ({ k: 'sheet:' + t.k, l: t.l }));
  const campo = (id: string) => (CAMPOS.monster ?? []).filter(c => c.id === id && e.fields?.[id]?.trim()).map(c => ({ k: c.id, l: c.label }));
  const outros = (CAMPOS.monster ?? []).filter(c => !['knownName', 'nickname', 'rumor'].includes(c.id) && e.fields?.[c.id]?.trim() && !CAMPOS_EM_TOPICOS.some(([f, k]) => f === c.id && tem.has(k.slice(6)))).map(c => ({ k: c.id, l: c.label }));
  const grupos: GrupoChaves[] = [
    { id: 'identidade', titulo: 'Identidade', chaves: [{ k: 'name', l: 'Nome' }, ...campo('knownName'), ...campo('nickname'), ...(e.imagePath || e.imageDefinitionId || e.definitionId ? [{ k: 'image', l: 'Imagem' }] : []), ...topicos('identidade')] },
    { id: 'ecologia', titulo: 'Ecologia e história', chaves: [...(deBlocos(e.description ?? []).trim() ? [{ k: 'description', l: 'Descrição do mestre' }] : []), ...topicos('ecologia'), ...campo('rumor'), ...outros] },
    { id: 'caracteristicas', titulo: 'Características e defesas', chaves: topicos('caracteristicas') },
    { id: 'habilidades', titulo: 'Habilidades', chaves: secoes.filter(s => ehHabilidade(s.k)).map(s => ({ k: 'sheet:' + s.k, l: s.l })) },
  ];
  return grupos.filter(g => g.chaves.length > 0);
}
/** `extras`: campos liberáveis que só esta janela conhece (ex.: classe e nível do personagem que virou NPC). */
export function gruposDeChaves(e: Conhecimento, extras: readonly Campo[] = []): GrupoChaves[] {
  if (e.category === 'monster') return gruposDaCriatura(e);
  const campos = [...(CAMPOS[e.category] ?? []).filter(c => !c.soMestre), ...extras];
  const preenchidos = (long: boolean) => campos.filter(c => !!c.long === long && !['nickname', 'knownName', 'rumor', 'publicName'].includes(c.id) && e.fields?.[c.id]?.trim()).map(c => ({ k: c.id, l: c.label }));
  const um = (id: string) => campos.filter(c => c.id === id && e.fields?.[id]?.trim()).map(c => ({ k: c.id, l: c.label }));
  const grupos: GrupoChaves[] = [
    { id: 'identidade', titulo: 'Identidade', chaves: [{ k: 'name', l: 'Nome' }, ...um('knownName'), ...um('nickname'), ...(e.imagePath || e.imageDefinitionId ? [{ k: 'image', l: 'Imagem' }] : []), ...(e.category === 'npc' && e.vitalStatus ? [{ k: 'vitalStatus', l: 'Estado vital' }] : [])] },
    { id: 'descricao', titulo: 'Descrição', chaves: [...um('rumor'), ...(deBlocos(e.description ?? []).trim() ? [{ k: 'description', l: 'Descrição' }] : []), ...preenchidos(false)] },
    { id: 'detalhes', titulo: 'Detalhes', chaves: preenchidos(true) },
    { id: 'ficha', titulo: 'Propriedades', chaves: (e.sheet ?? []).map(s => ({ k: 'sheet:' + s.k, l: s.l })) },
    { id: 'posse', titulo: 'Posse', chaves: e.category === 'item' || (e.category === 'discovery' && e.objectDefinitionId) ? [{ k: 'holders', l: 'Quem está com o item' }] : [] },
  ];
  return grupos.filter(g => g.chaves.length > 0);
}
export const estaRevelada = (reveladas: readonly string[], k: string) => reveladas.includes(k) || (k.startsWith('sheet:') && reveladas.includes('sheet'));

/** Liga ou desliga um conjunto de chaves. O curinga `sheet` é expandido antes de ocultar uma seção só. */
export function alternarChaves(reveladas: readonly string[], chaves: readonly string[], revelar: boolean, entrada: Conhecimento): string[] {
  const atual = new Set(reveladas);
  if (!revelar && atual.has('sheet') && chaves.some(k => k.startsWith('sheet:'))) {
    atual.delete('sheet');
    for (const s of entrada.sheet ?? []) atual.add('sheet:' + s.k);
  }
  for (const k of chaves) if (revelar) atual.add(k); else atual.delete(k);
  return [...atual].sort();
}
