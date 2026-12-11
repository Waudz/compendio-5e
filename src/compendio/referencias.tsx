import { nomeDeExibicao } from "../rules/nome-exibicao";
/** Citações no texto narrativo: `@[texto exibido](id do registro)`. O servidor saneia a projeção do jogador (0020):
 *  destino fechado chega só como texto, sem o ID. */
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAbrirEmAba } from '../abrirEmAba';
import { normalizar } from '../catalogue/nucleo/busca';
import type { TabSpec } from '../workspace';
import { nomesRegistro, useLinhasCampanha, type LinhaCompendio } from './consulta';
import { ConteudoLeve } from '../ConteudoLeve';
import type { BlocoTexto } from '../inicio';
import { EditorLazy } from '../EditorLazy';
import { blocosParaMarcacao, idDaCitacao, marcacaoParaBlocos, REF } from './textoRico';
import { srdItem, srdItemIds } from '../catalogue/srd-2014-items';

export const semReferencias = (t: string) => t.replace(REF, '$1');
export const montarReferencia = (nome: string, id: string) => `@[${nome.replace(/[[\]\n]/g, ' ').trim().slice(0, 120)}](${id})`;

export function BotaoReferencia({ spec, children, onAbrir }: { spec: TabSpec; children: ReactNode; onAbrir: (s: TabSpec) => void }) {
  const nav = useAbrirEmAba();
  return <button type="button" className="carta-ref" onClick={e => { if (!nav.aoClicar(e, spec)) onAbrir(spec); }} onAuxClick={e => nav.aoBotaoDoMeio(e, spec)}
    onMouseDown={e => { if (e.button === 1) e.preventDefault(); }} onContextMenu={e => nav.aoClicarDireitoRelacionado(e, spec, onAbrir)}>{children}</button>;
}

/** Destino de uma citação. Registros só quando quem lê os enxerga; itens e magias são regra pública. */
function specDaCitacao(id: string, nome: string, rows: readonly LinhaCompendio[]): TabSpec | undefined {
  const linhaDoRegistro = rows.find(r => r.id === id);
  if (linhaDoRegistro) return linhaDoRegistro.spec;
  const m = /^(item|magia)-(.+)$/.exec(id);
  return m ? { kind: m[1] as 'item' | 'magia', ref: m[2], title: nome } : undefined;
}

function linha(texto: string, rows: readonly LinhaCompendio[], onAbrir: (s: TabSpec) => void): ReactNode[] {
  const partes: ReactNode[] = [];
  let ultimo = 0;
  for (const m of texto.matchAll(REF)) {
    if (m.index > ultimo) partes.push(texto.slice(ultimo, m.index));
    // só vira link o registro que quem lê pode ver; os demais ficam como texto comum
    const id = idDaCitacao(m[2]), spec = specDaCitacao(id, m[1], rows);
    partes.push(spec ? <BotaoReferencia key={m.index} spec={spec} onAbrir={onAbrir}>{m[1]}</BotaoReferencia> : m[1]);
    ultimo = m.index + m[0].length;
  }
  if (ultimo < texto.length) partes.push(texto.slice(ultimo));
  return partes;
}

/** Leitura contínua: parágrafos separados por linha em branco; linha iniciada por `## ` é um subtítulo. */
export function TextoNarrativo({ texto, rows, onAbrir }: { texto: string; rows: readonly LinhaCompendio[]; onAbrir: (s: TabSpec) => void }) {
  const comCriatura = texto.includes('](monster-'), completas = useLinhasCampanha(comCriatura).rows;
  const linhas = comCriatura ? completas : rows;
  return <>{texto.split(/\n{2,}/).filter(p => p.trim()).map((p, i) => {
    const titulo = /^##\s+(.+?)(?:\n([\s\S]*))?$/.exec(p.trim());
    if (!titulo) return <p key={i} className="cd-texto">{linha(p, linhas, onAbrir)}</p>;
    return <div key={i}><h3>{titulo[1]}</h3>{titulo[2] && <p className="cd-texto">{linha(titulo[2], linhas, onAbrir)}</p>}</div>;
  })}</>;
}

/** Área de texto com busca de registros ao digitar `@`. O texto entre colchetes pode ser trocado livremente. */
export function CampoNarrativo({ label, value, onChange, maxLength, rows }: {
  label: string; value: string; onChange: (v: string) => void; maxLength: number; rows: readonly LinhaCompendio[];
}) {
  const id = useId(), area = useRef<HTMLTextAreaElement>(null);
  const [busca, setBusca] = useState<{ inicio: number; fim: number; termo: string } | null>(null);
  const atualizar = (texto: string, caret: number) => {
    const m = /(?:^|[\s(])@([^@\n[\]]{0,40})$/.exec(texto.slice(0, caret));
    setBusca(m ? { inicio: caret - m[1].length - 1, fim: caret, termo: m[1] } : null);
  };
  const achados = busca ? rows.filter(r => (r.entry || r.pc) && normalizar(r.title).includes(normalizar(busca.termo))).slice(0, 6) : [];
  const escolher = (r: LinhaCompendio) => {
    if (!busca) return;
    onChange((value.slice(0, busca.inicio) + montarReferencia(r.title, r.id) + value.slice(busca.fim)).slice(0, maxLength));
    setBusca(null);
    area.current?.focus();
  };
  return <div className="ref-campo">
    <label htmlFor={id}>{label}</label>
    <textarea ref={area} id={id} value={value} maxLength={maxLength} onKeyDown={e => { if (e.key === 'Escape' && busca) { e.stopPropagation(); setBusca(null); } }}
      onChange={e => { onChange(e.target.value); atualizar(e.target.value, e.target.selectionStart); }}/>
    {achados.length > 0 && <ul className="ref-sugestoes" aria-label={`Registros para citar em ${label}`}>{achados.map(r => <li key={r.id}>
      <button type="button" onClick={() => escolher(r)}><strong>{r.title}</strong><small>{nomesRegistro[r.category]}</small></button></li>)}</ul>}
  </div>;
}

const escapar = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** O texto cita o nome (palavra inteira, sem diferenciar acentos nem caixa)? Citações ao próprio registro não contam:
 *  o servidor já as troca pelo título público. */
export function citaNome(texto: string, nome: string, proprio: string) {
  const alvo = normalizar(nome).trim();
  if (alvo.length < 3) return false;
  const limpo = normalizar(texto.replace(REF, (_m, exibido: string, id: string) => (id.toLowerCase() === proprio.toLowerCase() ? ' ' : exibido)));
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escapar(alvo)}($|[^\\p{L}\\p{N}])`, 'u').test(limpo);
}

/** O antigo subtítulo `## ` do texto simples continua sendo um subtítulo. */
const comSubtitulos = (blocos: BlocoTexto[]) => blocos.flatMap(b => {
  const itens = b.type === 'paragraph' && Array.isArray(b.content) ? b.content as { text?: string }[] : [];
  const m = /^##\s+(.+?)(?:\n([\s\S]*))?$/.exec(itens[0]?.text ?? '');
  if (!m) return [b];
  const resto = (m[2] ?? '').trim();
  return [{ type: 'heading', props: { level: 2 }, content: [{ type: 'text', text: m[1], styles: {} }] } as BlocoTexto,
    ...(resto ? [{ type: 'paragraph', content: [{ type: 'text', text: resto, styles: {} }] } as BlocoTexto] : [])];
});

function ComLinks({ blocos, onAbrir }: { blocos: BlocoTexto[]; onAbrir: (s: TabSpec) => void }) {
  const { rows } = useLinhasCampanha(true);
  return <ConteudoLeve blocos={comSubtitulos(blocos)} texto={t => <>{linha(t, rows, onAbrir)}</>}/>;
}
/** Conteúdo em blocos com as citações: links quando há para onde ir, texto comum quando não há. */
export function BlocosComReferencias({ blocos, onAbrir }: { blocos: BlocoTexto[]; onAbrir?: (s: TabSpec) => void }) {
  return onAbrir ? <ComLinks blocos={blocos} onAbrir={onAbrir}/> : <ConteudoLeve blocos={comSubtitulos(blocos)} texto={semReferencias}/>;
}

/** Tudo o que o texto cita, uma vez cada e por tipo, num bloco recolhido. Só entra o que quem lê já pode abrir. */
export function MencoesDoTexto({ blocos, onAbrir }: { blocos: BlocoTexto[]; onAbrir: (s: TabSpec) => void }) {
  const citaveis = useCitaveis(), ids = new Set<string>(), nav = useAbrirEmAba();
  const andar = (v: unknown) => { if (typeof v === 'string') for (const m of v.matchAll(/@[[^]]*](([^)s]+))/g)) ids.add(m[1]); else if (v && typeof v === 'object') Object.values(v).forEach(andar); };
  andar(blocos);
  const grupos = new Map<string, Citavel[]>();
  for (const c of citaveis) if (ids.delete(c.id)) (grupos.get(c.detalhe) ?? grupos.set(c.detalhe, []).get(c.detalhe)!).push(c);
  if (!grupos.size) return null;
  return <details className="mencoes-do-texto"><summary>Mencionados ({[...grupos.values()].reduce((n, l) => n + l.length, 0)})</summary>
    {[...grupos].map(([tipo, lista]) => <p key={tipo}><span>{tipo}</span>{lista.map(c => <button key={c.id} type="button" className="btn-link" onClick={e => { if (!nav.aoClicar(e, c.spec)) onAbrir(c.spec); }} onAuxClick={e => nav.aoBotaoDoMeio(e, c.spec)} onMouseDown={e => { if (e.button === 1) e.preventDefault(); }} onContextMenu={e => nav.aoClicarDireitoRelacionado(e, c.spec, onAbrir)}>{c.titulo}</button>)}</p>)}
  </details>;
}

/** Registros que podem ser citados com `@` no editor. */
export function useCitaveis(proprio?: string): Citavel[] {
  const { rows } = useLinhasCampanha(true);
  const [magias, setMagias] = useState<readonly { id: string; nome: string }[]>([]);
  useEffect(() => { let vivo = true; void import('../catalogue/contratos').then(c => c.todasAsMagias()).then(m => { if (vivo) setMagias(m); }, () => {}); return () => { vivo = false; }; }, []);
  return useMemo(() => {
    const citavel = (id: string, titulo: string, detalhe: string, spec: TabSpec): Citavel => ({ id, titulo, detalhe, texto: montarReferencia(titulo, id), spec });
    return [...rows.filter(r => r.id !== proprio).map(r => citavel(r.id, nomeDeExibicao(r.title, r.alcunha, "both"), nomesRegistro[r.category] ?? 'Criatura', r.spec)),
      ...[...srdItemIds()].map(x => srdItem(x)!).map(i => citavel(`item-${i.id}`, i.nome, 'Item', { kind: 'item', ref: i.id, title: i.nome })),
      ...magias.map(m => citavel(`magia-${m.id}`, m.nome, 'Magia', { kind: 'magia', ref: m.id, title: m.nome }))];
  }, [rows, magias, proprio]);
}
export type Citavel = { id: string; titulo: string; detalhe: string; texto: string; spec: TabSpec };

/** Campo de texto narrativo com o editor de blocos compartilhado: `@` cita um registro pelo nome, sem mostrar o ID, e a linha de subtítulo é um bloco de título.
 *  O valor guardado continua sendo o texto com `@[nome](id)` e `## `, então registros antigos abrem e salvam sem conversão. */
export function CampoRico({ label, value, onChange, maxLength, citaveis }: { label: string; value: string; onChange: (v: string) => void; maxLength: number;
  citaveis: Citavel[] }) {
  const inicial = useMemo(() => marcacaoParaBlocos(value), []);   // lido uma vez: quem edita é o editor
  const [excedeu, setExcedeu] = useState(false);
  return <div className="campo-editor campo-rico">
    <span className="campo-rotulo">{label}</span>
    <EditorLazy inicial={inicial} rotulo={label} citaveis={citaveis} onChange={b => {
      const t = blocosParaMarcacao(b);
      setExcedeu(t.length > maxLength);
      onChange(t.slice(0, maxLength));
    }}/>
    {excedeu && <small className="muted" role="status">Limite de {maxLength} caracteres atingido: o excedente não será guardado.</small>}
  </div>;
}
