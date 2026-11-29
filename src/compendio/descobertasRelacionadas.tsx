/** Descobertas que escreveram sobre, para ou por um registro. Autoria e destinatário vêm dos vínculos; "Mencionado em" é derivado do
 *  texto (as citações com @). Uma única fonte para cada relação, nada é gravado aqui. Só entra o que a projeção entregou a quem olha,
 *  então contagens e pesquisa nunca incluem o que está oculto. */
import { useState } from 'react';
import { normalizar } from '../catalogue/nucleo/busca';
import type { TabSpec } from '../workspace';
import { useAbrirEmAba } from '../abrirEmAba';
import type { CodexLink, Conhecimento } from './conhecimento';
import { registroSpec } from './navegacao';
import { nomeDaRelacao } from './relacoes';
import { tipoDaDescoberta } from './tiposDescoberta';

export const ehDescobertaDoVinculo = (l: Pick<CodexLink, 'category'>) => l.category === 'discovery' || l.category === 'item';
export const citaRegistro = (e: Pick<Conhecimento, 'description' | 'fields'>, id: string) =>
  JSON.stringify([e.description ?? [], e.fields ?? {}]).toLowerCase().includes(`](${id.toLowerCase()})`);

export type Relacionada = { id: string; title: string; tipo?: string; relacoes: string[]; grupo: string };
const grupoDe = (links: CodexLink[], tipo?: string) => {
  if (links.some(l => l.kind === 'author')) return tipo === 'Carta' ? 'Cartas escritas' : 'Escritos';
  if (links.some(l => l.kind === 'recipient')) return 'Cartas recebidas';
  if (links.some(l => l.kind === 'creator')) return 'Criações';
  return links.length ? 'Outras relações' : 'Outras menções';
};
const ORDEM = ['Cartas escritas', 'Cartas recebidas', 'Escritos', 'Criações', 'Outras relações', 'Outras menções'];

/** Um documento aparece uma única vez, com todas as relações juntas. */
export function descobertasDe(id: string, links: readonly CodexLink[], items: readonly Conhecimento[]): Relacionada[] {
  const mapa = new Map<string, { title: string; links: CodexLink[]; citado: boolean }>();
  for (const l of links) if (ehDescobertaDoVinculo(l) && l.targetId !== id) {
    const atual = mapa.get(l.targetId) ?? { title: l.title, links: [], citado: false };
    atual.links.push(l); mapa.set(l.targetId, atual);
  }
  for (const e of items) if ((e.category === 'discovery' || e.category === 'item') && e.id !== id && citaRegistro(e, id)) {
    const atual = mapa.get(e.id) ?? { title: e.title, links: [], citado: false };
    atual.citado = true; mapa.set(e.id, atual);
  }
  return [...mapa].map(([eid, v]) => {
    const entry = items.find(e => e.id === eid), tipo = entry ? tipoDaDescoberta(entry) : undefined;
    const relacoes = [...new Set([...v.links.map(l => nomeDaRelacao(l.kind, l.relation)), ...(v.citado ? ['Mencionado em'] : [])])];
    return { id: eid, title: entry?.title ?? v.title, tipo, relacoes, grupo: grupoDe(v.links, tipo) };
  }).sort((a, b) => ORDEM.indexOf(a.grupo) - ORDEM.indexOf(b.grupo) || a.title.localeCompare(b.title, 'pt-BR'));
}

export function DescobertasRelacionadas({ id, links, items, onOpenContent }: { id: string; links: readonly CodexLink[]; items: readonly Conhecimento[]; onOpenContent: (s: TabSpec) => void }) {
  // recolhida por padrão: a lista só é montada ao expandir
  const [aberta, setAberta] = useState(false), [busca, setBusca] = useState(''), [grupo, setGrupo] = useState('');
  const nav = useAbrirEmAba();
  const todas = descobertasDe(id, links, items);
  if (!todas.length) return null;
  const termo = normalizar(busca.trim());
  const visiveis = aberta ? todas.filter(d => (!grupo || d.grupo === grupo) && (!termo || normalizar(d.title).includes(termo))) : [];
  const grupos = ORDEM.filter(g => todas.some(d => d.grupo === g));
  return <section className="cd-relations cd-descobertas-relacionadas" aria-label="Descobertas relacionadas">
    <h2><button type="button" aria-expanded={aberta} onClick={() => setAberta(a => !a)}>Descobertas relacionadas ({todas.length})</button></h2>
    {aberta && <>
      {todas.length > 8 && <div className="row">
        <input type="search" aria-label="Pesquisar nas Descobertas relacionadas" placeholder="Pesquisar…" value={busca} onChange={e => setBusca(e.target.value)}/>
        <select aria-label="Filtrar Descobertas relacionadas" value={grupo} onChange={e => setGrupo(e.target.value)}><option value="">Todas</option>{grupos.map(g => <option key={g}>{g}</option>)}</select>
      </div>}
      {!visiveis.length && <p className="muted" role="status">Nenhuma Descoberta com esse filtro.</p>}
      {grupos.map(g => {
        const itens = visiveis.filter(d => d.grupo === g);
        return itens.length ? <div key={g}><h3>{g} ({itens.length})</h3><ul>{itens.map(d => {
          const spec = registroSpec(d.id, d.title);
          return <li key={d.id}><button type="button" onClick={e => { if (!nav.aoClicar(e, spec)) onOpenContent(spec); }} onAuxClick={e => nav.aoBotaoDoMeio(e, spec)} onContextMenu={e => nav.aoClicarDireito(e, spec)}>
            <strong>{d.title}</strong>{' '}<small>{[...d.relacoes, d.tipo].filter(Boolean).join(' · ')}</small></button></li>;
        })}</ul></div> : null;
      })}
    </>}
  </section>;
}
