/** Níveis de conhecimento: atalhos do mestre sobre a lista de informações liberadas. Quem decide o que o jogador recebe é essa
 *  lista, aplicada no servidor; o nome do nível nunca chega a ele. */
import { gruposDeChaves } from './chaves';
import type { CodexCategoria, Conhecimento } from './conhecimento';
import { ehRegistroDeDocumento } from './tiposDescoberta';

export type Nivel = 'desconhecido' | 'relatado' | 'reconhecido' | 'estudado' | 'especializado' | 'conhecido' | 'aprofundado' | 'localizado' | 'visitado' | 'explorado' | 'identificado' | 'descoberta';
/** Rótulos gravados antes da 0050; o banco sem ela só aceita estes. */
export type NivelAntigo = 'rumor' | 'identificado' | 'conhecido';
export const NOMES_NIVEL: Record<Nivel, string> = { desconhecido: 'Desconhecido', relatado: 'Relatado', reconhecido: 'Reconhecido', estudado: 'Estudado', especializado: 'Especializado', conhecido: 'Conhecido', aprofundado: 'Aprofundado', localizado: 'Localizado', visitado: 'Visitado', explorado: 'Explorado', identificado: 'Identificado', descoberta: 'Descoberta' };
const ESCADA: Partial<Record<CodexCategoria, Nivel[]>> = {
  monster: ['desconhecido', 'relatado', 'reconhecido', 'estudado', 'especializado'],
  npc: ['desconhecido', 'relatado', 'reconhecido', 'conhecido', 'aprofundado'],
  location: ['desconhecido', 'relatado', 'localizado', 'visitado', 'explorado'],
  organization: ['desconhecido', 'relatado', 'identificado', 'conhecido', 'aprofundado'],
};
/** Descobertas (e páginas de item) têm só dois estados. */
export const ehDescoberta = (c: CodexCategoria) => c === 'discovery' || c === 'item';
export const niveisDe = (c: CodexCategoria): Nivel[] => ehDescoberta(c) ? ['desconhecido', 'descoberta'] : ESCADA[c]!;
export const rotuloDoNivel = (n: Nivel, c: CodexCategoria) => ehDescoberta(c) && n === 'desconhecido' ? 'Não descoberta' : NOMES_NIVEL[n];
/** Para o banco que ainda não tem os níveis novos. */
export const nivelAntigo = (n: Nivel, c: CodexCategoria): Nivel | NivelAntigo => ehDescoberta(c) || n === 'desconhecido' ? n
  : n === 'relatado' ? 'rumor' : n === niveisDe(c)[2] ? 'identificado' : 'conhecido';

/** O nível é só um rótulo: registros antigos são traduzidos sem alterar o que está liberado. */
export function nivelDe(e: { category: CodexCategoria; visible: boolean; revealed?: string[]; knowledgeLevel?: Nivel | NivelAntigo }): Nivel {
  if (!e.visible) return 'desconhecido';
  if (ehDescoberta(e.category)) return 'descoberta';
  const escada = niveisDe(e.category), guardado = e.knowledgeLevel;
  if (guardado === 'rumor') return 'relatado';
  if (guardado && escada.includes(guardado as Nivel)) return guardado as Nivel;
  if (guardado === 'identificado') return escada[2];
  if (guardado === 'conhecido') return escada[3];
  return (e.revealed ?? []).includes('name') ? escada[2] : 'relatado';
}

/** O que cada degrau acrescenta. Vínculos, observações privadas, posse, estado vital e mecânica nunca entram. */
const DEGRAUS: Partial<Record<CodexCategoria, string[][]>> = {
  monster: [
    ['knownName', 'nickname', 'description', 'sheet:con-descricao', 'rumor'],
    ['name', 'image', 'sheet:con-tipo', 'sheet:con-tamanho'],
    ['sheet:con-habitat', 'sheet:con-tendencia', 'sheet:con-comportamento', 'sheet:con-alimentacao', 'sheet:con-sociedade', 'sheet:con-origem', 'sheet:con-idiomas'],
    ['sheet:con-atributos', 'sheet:con-resistencias', 'sheet:con-imunidades', 'sheet:con-vulnerabilidades', 'sheet:con-sentidos', 'sheet:hab-*'],
  ],
  npc: [['knownName', 'rumor'], ['name', 'image', 'race'], ['nickname', 'occupation', 'birthplace', 'residence', 'description'], ['history']],
  location: [['knownName', 'rumor'], ['name', 'type', 'region'], ['nickname', 'image', 'description'], ['history']],
  organization: [['knownName', 'rumor'], ['name', 'image', 'type'], ['nickname', 'description', 'headquarters'], ['history']],
};
/** Ponto de partida de cada nível, só com o que tem conteúdo. */
export function presetDe(nivel: Nivel, e: Conhecimento): string[] {
  const disponiveis = gruposDeChaves(e).flatMap(g => g.chaves.map(c => c.k));
  if (nivel === 'desconhecido') return [];
  if (nivel === 'descoberta') return ['name', 'nickname', 'image', 'description', 'history', 'type', 'origin', 'context', 'purpose'].filter(k => disponiveis.includes(k));
  const pedidas = DEGRAUS[e.category]!.slice(0, niveisDe(e.category).indexOf(nivel)).flat();
  // sem nome conhecido, é a alcunha que identifica quem foi apenas relatado
  if (!disponiveis.includes('knownName')) pedidas.push('nickname');
  return [...new Set(disponiveis.filter(k => pedidas.includes(k) || (pedidas.includes('sheet:hab-*') && k.startsWith('sheet:hab-'))))];
}

const NEUTROS: Record<CodexCategoria, string> = { npc: 'Pessoa desconhecida', location: 'Local desconhecido', organization: 'Organização desconhecida', monster: 'Criatura desconhecida', discovery: 'Descoberta sem nome', item: 'Descoberta sem nome' };
/** A mesma regra do servidor (codex_public_title): nome, nome conhecido, alcunha ou um título neutro. */
export function tituloAutorizado(e: Pick<Conhecimento, 'category' | 'title' | 'fields'>, liberadas: readonly string[]): string {
  if (liberadas.includes('name')) return e.title;
  if (e.category === 'npc' && e.fields?.publicName?.trim()) return e.fields.publicName.trim();   // 0082: "Nome para jogadores" vale antes das regras antigas
  for (const k of ['knownName', 'nickname']) if (liberadas.includes(k) && e.fields?.[k]?.trim()) return e.fields[k]!.trim();
  return NEUTROS[e.category];
}

/** O que o mestre vê no olho de um registro (cartão e página). Documento: liberado ou não. Demais: o nível de conhecimento.
 *  Sem registro no Compêndio, os jogadores não veem nada. */
export function seloDoRegistro(e: (Parameters<typeof nivelDe>[0] & Parameters<typeof ehRegistroDeDocumento>[0]) | undefined, categoria: string): { visivel: boolean; texto: string } | undefined {
  if (e && ehRegistroDeDocumento(e)) return { visivel: e.visible, texto: e.visible ? 'Liberado' : 'Não liberado' };
  return e?.visible ? { visivel: true, texto: `Jogadores: ${rotuloDoNivel(nivelDe(e), categoria as CodexCategoria)}` } : { visivel: false, texto: 'Oculto dos jogadores' };
}
