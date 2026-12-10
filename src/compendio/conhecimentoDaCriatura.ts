/** Blocos da ficha de jogo que o mestre libera um a um (0049). Cada bloco vira uma seção do registro; o servidor entrega ao
 *  jogador só as liberadas, e é com elas que a mesma ficha de criatura é montada. Nada aqui lê o catálogo no lado do jogador. */
import type { Monstro } from '../catalogue/sistemas/dnd5e-2014/esquemas';
import type { Conhecimento } from './conhecimento';

const BLOCOS: readonly [string, string, readonly (keyof Monstro)[]][] = [
  ['bloco-tipo', 'Tipo, tamanho e tendência', ['tipo', 'tamanho', 'tendencia']],
  ['bloco-ca', 'Classe de armadura', ['ca', 'caDetalhe']],
  ['bloco-pv', 'Pontos de vida', ['pv', 'dadosVida']],
  ['bloco-deslocamento', 'Deslocamento', ['deslocamento', 'planar']],
  ['bloco-atributos', 'Atributos', ['atributos']],
  ['bloco-pericias', 'Testes de resistência e perícias', ['salvaguardas', 'pericias']],
  ['bloco-sentidos', 'Sentidos e idiomas', ['sentidos', 'percepcaoPassiva', 'idiomas']],
  ['bloco-defesas', 'Resistências, imunidades e vulnerabilidades', ['defesas']],
  ['bloco-nd', 'Nível de desafio', ['nd', 'xp']],
  ['bloco-tracos', 'Características', ['tracos']],
  ['bloco-acoes', 'Ações e reações', ['acoes', 'formas']],
];
export const ehBloco = (k: string) => k.startsWith('bloco-');

const temConteudo = (v: unknown): boolean => v !== undefined && v !== '' && v !== null
  && (Array.isArray(v) ? v.length > 0 : typeof v !== 'object' || Object.values(v as object).some(temConteudo));

export function secoesDaCriatura(m: Monstro) {
  return BLOCOS.flatMap(([k, l, campos]) => {
    const dados = Object.fromEntries(campos.filter(c => temConteudo(m[c])).map(c => [c, m[c]]));
    return Object.keys(dados).length ? [{ k, l, v: JSON.stringify(dados) }] : [];
  });
}

const VAZIA = {
  id: '', en: '', traduzido: true, tipo: '', tamanho: '', nd: 0, xp: 0, tendencia: '', tendenciaEn: '', ca: 0, pv: 0, dadosVida: '', deslocamento: {},
  atributos: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, percepcaoPassiva: 0, sentidos: {}, idiomas: '',
  defesas: { resistencias: [], imunidades: [], vulnerabilidades: [], condicoes: [], resistenciasTexto: '', imunidadesTexto: '', vulnerabilidadesTexto: '', condicoesTexto: '' },
  ambientes: [], tracos: [], acoes: [], origem: 'srd-2014',
} as unknown as Monstro;

/** A criatura como o registro a entrega: só os blocos recebidos; um bloco ilegível é ignorado. */
export function criaturaConhecida(e: Pick<Conhecimento, 'title' | 'sheet'>): { monstro: Monstro; blocos: ReadonlySet<string> } {
  let monstro: Monstro = { ...VAZIA, nome: e.title };
  const blocos = new Set<string>();
  for (const s of e.sheet ?? []) {
    const bloco = BLOCOS.find(([k]) => k === s.k);
    if (!bloco) continue;
    try { monstro = { ...monstro, ...(JSON.parse(s.v) as Partial<Monstro>), nome: e.title }; blocos.add(s.k); } catch { /* ignora */ }
  }
  return { monstro, blocos };
}
