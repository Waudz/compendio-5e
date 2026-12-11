/** Descobertas que escreveram sobre, para ou por um registro. Autoria e destinatário vêm dos vínculos; "Mencionado em" é derivado do
 *  texto (as citações com @). Uma única fonte para cada relação, nada é gravado aqui. Só entra o que a projeção entregou a quem olha,
 *  então contagens e pesquisa nunca incluem o que está oculto. */
import { useAbrirConsulta } from './ConsultaCarta';
import { useState } from 'react';
import { normalizar } from '../catalogue/nucleo/busca';
import type { TabSpec } from '../workspace';
import { useAbrirEmAba } from '../abrirEmAba';
import type { CodexLink, Conhecimento } from './conhecimento';
import { registroSpec } from './navegacao';
import { nomeDaRelacao } from './relacoes';
import { tipoDaDescoberta, rotuloDoTipo } from './tiposDescoberta';
import { ImagemLinha } from './ComponentesCategoria';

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

/** Lista direta de cartões compactos (os mesmos das relações do Compêndio): imagem, título, tipo · relação e, quando há, o remetente. */
export function DescobertasRelacionadas({ id, links, items, onOpenContent }: { id: string; links: readonly CodexLink[]; items: readonly Conhecimento[]; onOpenContent: (s: TabSpec) => void }) {
  const [busca, setBusca] = useState('');
  const nav = useAbrirEmAba(), consultar = useAbrirConsulta(onOpenContent);
  const todas = descobertasDe(id, links, items);
  if (!todas.length) return null;
  const termo = normalizar(busca.trim());
  const visiveis = todas.filter(d => !termo || normalizar(d.title).includes(termo));
  return <section className="cd-relations cd-descobertas-relacionadas" aria-label="Documentos relacionados">
    <h2>Documentos relacionados ({todas.length})</h2>
    {todas.length > 8 && <div className="row"><input type="search" aria-label="Pesquisar nos Documentos relacionados" placeholder="Pesquisar…" value={busca} onChange={e => setBusca(e.target.value)}/></div>}
    {!visiveis.length && <p className="muted" role="status">Nenhum documento com esse filtro.</p>}
    <ul className="cd-relation-list">{visiveis.map(d => {
      const spec = registroSpec(d.id, d.title), entry = items.find(e => e.id === d.id);
      const remetente = entry && !d.relacoes.includes('Escreveu') ? entry.fields?.author?.trim() : '';
      return <li key={d.id}><button type="button" className="cd-relation" onClick={e => { if (!nav.aoClicar(e, spec)) consultar(spec); }} onAuxClick={e => nav.aoBotaoDoMeio(e, spec)} onMouseDown={e => { if (e.button === 1) e.preventDefault(); }} onContextMenu={e => nav.aoClicarDireito(e, spec)}>
        {entry ? <ImagemLinha row={{ id: d.id, title: d.title, subtitle: '', body: '', category: entry.category, spec, entry }} size={40}/> : null}
        <span><strong>{d.title}</strong>{' '}<small>{[d.tipo && rotuloDoTipo(d.tipo), ...d.relacoes].filter(Boolean).join(' · ')}</small>{remetente ? <small className="cd-complemento">Remetente: {remetente}</small> : null}</span>
      </button></li>;
    })}</ul>
  </section>;
}
