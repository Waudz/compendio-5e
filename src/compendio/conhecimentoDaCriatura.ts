/** O que se pode saber sobre uma criatura (enciclopédia, 0050). Cada informação é uma seção do registro: o mestre libera uma a
 *  uma e o servidor entrega ao jogador só as liberadas. Valores de combate (CA, PV, deslocamento, desafio, bônus, dano, CD,
 *  percepção passiva e texto de regra) nunca entram aqui. */
import type { Monstro } from '../catalogue/sistemas/dnd5e-2014/esquemas';
import { rotuloAmbiente, rotuloSentido, rotuloTipoCriatura, tamanhoDoTipo } from '../catalogue/sistemas/dnd5e-2014/rotulos';
import { metros } from '../catalogue/sistemas/dnd5e-2014/formatar';
import type { Narrativa } from '../catalogue/sistemas/dnd5e-2014/narrativas';
import type { Conhecimento } from './conhecimento';

export type Secao = { k: string; l: string; v: string };
export type GrupoDaCriatura = 'identidade' | 'ecologia' | 'caracteristicas';
export const TOPICOS: readonly { k: string; l: string; grupo: GrupoDaCriatura; /** Campo do registro que o mestre pode ter escrito. */ campo?: string; /** Texto livre, ajustável pelo mestre. */ texto?: keyof Omit<Narrativa, 'habilidades'> }[] = [
  { k: 'con-tipo', l: 'Tipo de criatura', grupo: 'identidade' },
  { k: 'con-tamanho', l: 'Tamanho', grupo: 'identidade' },
  { k: 'con-tendencia', l: 'Tendência', grupo: 'identidade' },
  { k: 'con-descricao', l: 'Descrição', grupo: 'ecologia', texto: 'descricao' },
  { k: 'con-habitat', l: 'Habitat', grupo: 'ecologia', campo: 'habitat', texto: 'habitat' },
  { k: 'con-comportamento', l: 'Comportamento', grupo: 'ecologia', campo: 'behavior', texto: 'comportamento' },
  { k: 'con-alimentacao', l: 'Alimentação', grupo: 'ecologia', campo: 'diet', texto: 'alimentacao' },
  { k: 'con-sociedade', l: 'Sociedade', grupo: 'ecologia', campo: 'society', texto: 'sociedade' },
  { k: 'con-origem', l: 'Origem e história', grupo: 'ecologia', campo: 'history', texto: 'origem' },
  { k: 'con-idiomas', l: 'Idiomas', grupo: 'caracteristicas' },
  { k: 'con-atributos', l: 'Atributos', grupo: 'caracteristicas' },
  { k: 'con-resistencias', l: 'Resistências', grupo: 'caracteristicas' },
  { k: 'con-imunidades', l: 'Imunidades', grupo: 'caracteristicas' },
  { k: 'con-vulnerabilidades', l: 'Vulnerabilidades', grupo: 'caracteristicas' },
  { k: 'con-sentidos', l: 'Sentidos', grupo: 'caracteristicas' },
];
export const ehConhecimento = (k: string) => k.startsWith('con-') || k.startsWith('hab-');
export const ehHabilidade = (k: string) => k.startsWith('hab-');
/** Textos que o mestre pode ajustar. */
export const ehTextoLivre = (k: string) => ehHabilidade(k) || TOPICOS.some(t => t.k === k && !!t.texto);

const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32);

/** Capacidades descobertas uma a uma: nome e descrição narrativa. O texto de regra fica só na ficha do mestre. */
function habilidades(m: Monstro, narrativa: Narrativa): Secao[] {
  const usadas = new Set<string>();
  return [...m.tracos, ...m.acoes].map(h => {
    let k = 'hab-' + (slug(h.en || h.n) || 'capacidade');
    for (let i = 2; usadas.has(k); i++) k = `hab-${slug(h.en || h.n)}-${i}`;
    usadas.add(k);
    return { k, l: h.n.slice(0, 80), v: narrativa.habilidades?.[h.n] ?? '' };
  });
}

/** Seções a gravar no registro. O que o mestre já ajustou (`atuais`) ou escreveu no registro prevalece sobre o texto do catálogo. */
export function secoesDaCriatura(m: Monstro, { narrativa = {}, fields = {}, atuais = [] }: { narrativa?: Narrativa; fields?: Record<string, string>; atuais?: readonly Secao[] } = {}): Secao[] {
  const guardado = new Map(atuais.filter(s => ehConhecimento(s.k)).map(s => [s.k, s.v]));
  const valores: Record<string, string> = {
    'con-tipo': rotuloTipoCriatura(m.tipo),
    'con-tamanho': tamanhoDoTipo(m.tipo, m.tamanho),
    'con-tendencia': m.tendencia,
    'con-idiomas': m.idiomas,
    'con-atributos': JSON.stringify(m.atributos),
    'con-resistencias': m.defesas.resistenciasTexto,
    'con-imunidades': [m.defesas.imunidadesTexto, m.defesas.condicoesTexto && `Condições: ${m.defesas.condicoesTexto}`].filter(Boolean).join(' · '),
    'con-vulnerabilidades': m.defesas.vulnerabilidadesTexto,
    // só os sentidos especiais: a percepção passiva é do mestre
    'con-sentidos': Object.entries(m.sentidos).map(([s, v]) => `${rotuloSentido(s)} ${metros(v!)}`).join(', '),
  };
  const topicos = TOPICOS.flatMap(t => {
    const v = (t.texto
      ? (t.campo && fields[t.campo]?.trim()) || guardado.get(t.k)?.trim() || narrativa[t.texto] || (t.texto === 'habitat' ? m.ambientes.map(rotuloAmbiente).join(', ') : '')
      : valores[t.k]) ?? '';
    return v.trim() ? [{ k: t.k, l: t.l, v: v.trim() }] : [];
  });
  return [...topicos, ...habilidades(m, narrativa).map(h => ({ ...h, v: guardado.get(h.k)?.trim() || h.v }))];
}

export type CriaturaVista = {
  tipo?: string; tamanho?: string; tendencia?: string; atributos?: Monstro['atributos'];
  textos: Secao[]; caracteristicas: Secao[]; habilidades: Secao[];
};
/** A criatura como o registro a entrega ao jogador: só o que veio nas seções de conhecimento. */
export function criaturaConhecida(e: Pick<Conhecimento, 'sheet'>): CriaturaVista {
  const secoes = new Map((e.sheet ?? []).filter(s => ehConhecimento(s.k)).map(s => [s.k, s]));
  const topicos = (grupo: GrupoDaCriatura) => TOPICOS.filter(t => t.grupo === grupo && secoes.has(t.k)).map(t => secoes.get(t.k)!);
  let atributos: Monstro['atributos'] | undefined;
  try { const v = secoes.get('con-atributos')?.v; if (v) atributos = JSON.parse(v) as Monstro['atributos']; } catch { /* ilegível: não aparece */ }
  return {
    tipo: secoes.get('con-tipo')?.v, tamanho: secoes.get('con-tamanho')?.v, tendencia: secoes.get('con-tendencia')?.v, atributos,
    textos: topicos('ecologia'), caracteristicas: topicos('caracteristicas').filter(s => s.k !== 'con-atributos'),
    habilidades: [...secoes.values()].filter(s => ehHabilidade(s.k)),
  };
}
