/** Editor único de características e ações de uma criatura: usado pelo editor da definição (Bestiário da campanha) e pela personalização
 *  de uma criatura de encontro. Cada entrada é uma linha compacta (resumo, editar, menu); adicionar e editar usam o MESMO formulário, que só
 *  grava ao confirmar. O texto de cada ação continua sendo a fonte das rolagens: o formulário de ataque apenas o escreve no formato lido por elas. */
import { useMemo, useState } from 'react';
import { Copy, Pencil, Plus, Trash2 } from 'lucide-react';
import { itensDoCatalogo } from '../catalogue/srd-2014-items';
import type { Monstro } from '../catalogue/sistemas/dnd5e-2014/esquemas';
import { rotuloGrupoAcao } from '../catalogue/sistemas/dnd5e-2014/rotulos';
import { Modal } from '../ui/Modal';
import { MenuDeAcoes } from '../ui/MenuDeAcoes';
import { ataqueDaArma, lerCamposDoAtaque, textoDoAtaque, type CamposDeAtaque } from './ataqueDeArma';

type Lista = Monstro['acoes'];
type Entrada = Lista[number];
type Grupo = NonNullable<Entrada['grupo']>;
export type ConteudoDeHabilidades = { tracos: Monstro['tracos']; acoes: Lista };
const SECOES: readonly Grupo[] = ['ACTION', 'BONUS_ACTION', 'REACTION', 'LEGENDARY_ACTION', 'LAIR_ACTION'];
const grupoDe = (x: Entrada): Grupo => x.grupo ?? 'ACTION';

/** Resumo de uma linha: o ataque em números ("+3 · 1d4 + 1 perfurante · 1,5 m") ou o início do texto. */
export function resumoDaEntrada(x: Entrada): string {
  const c = lerCamposDoAtaque(x.t);
  if (c) return [`${c.bonus < 0 ? '' : '+'}${c.bonus}`, [c.dano, c.tipoDeDano].filter(Boolean).join(' '), c.alcance].filter(Boolean).join(' · ');
  const t = x.t.replace(/\s+/g, ' ').trim();
  return t.length > 90 ? `${t.slice(0, 89)}…` : t;
}

type Rascunho = { nome: string; grupo: Grupo; formato: 'ataque' | 'texto'; texto: string; arma: string; ataque: Omit<CamposDeAtaque, 'bonus'> & { bonus: string } };
const ATAQUE_VAZIO: Rascunho['ataque'] = { tipo: 'corpo', bonus: '0', alcance: '1,5 m', dano: '', tipoDeDano: '', descricao: '' };
const comoTexto = (a: Rascunho['ataque']) => textoDoAtaque({ ...a, bonus: Number(a.bonus.replace('+', '')) || 0 });

function rascunhoDe(x: Entrada | undefined, grupo: Grupo, ehAcao: boolean): Rascunho {
  const c = x && ehAcao ? lerCamposDoAtaque(x.t) : null;
  return { nome: x?.n ?? '', grupo: x ? grupoDe(x) : grupo, formato: !ehAcao || (x && !c) ? 'texto' : 'ataque', texto: x?.t ?? '', arma: '',
    ataque: c ? { ...c, bonus: String(c.bonus), descricao: c.descricao ?? '' } : ATAQUE_VAZIO };
}

/** Formulário único de adicionar e editar. Escolher uma arma só preenche os campos; nada é gravado até confirmar. */
function FormularioDeEntrada({ inicial, ehAcao, grupo, criatura, onConfirmar, onFechar }: {
  inicial?: Entrada; ehAcao: boolean; grupo: Grupo; criatura: Pick<Monstro, 'atributos' | 'nd'>; onConfirmar: (e: Entrada) => void; onFechar: () => void;
}) {
  const armas = useMemo(() => itensDoCatalogo().filter(i => i.categoria === 'arma' && i.arma?.dano).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), []);
  const [r, setR] = useState<Rascunho>(() => rascunhoDe(inicial, grupo, ehAcao));
  const ataque = r.formato === 'ataque';
  const campo = (patch: Partial<Rascunho['ataque']>) => setR(v => ({ ...v, ataque: { ...v.ataque, ...patch } }));
  const escolherArma = (id: string) => {
    const a = armas.find(x => x.id === id), gerado = a && ataqueDaArma(a, criatura), c = gerado && lerCamposDoAtaque(gerado.t);
    if (!gerado || !c) { setR(v => ({ ...v, arma: '' })); return; }
    setR(v => ({ ...v, arma: id, nome: gerado.n, ataque: { ...c, bonus: String(c.bonus), descricao: v.ataque.descricao || c.descricao || '' } }));
  };
  const texto = ataque ? comoTexto(r.ataque) : r.texto;
  const ok = !!r.nome.trim() && !!texto.trim() && (!ataque || !!r.ataque.dano.trim());
  const confirmar = () => {
    const base = inicial ?? { n: '', en: 'Custom', t: '', tr: true as const };
    const mudouNome = r.nome.trim() !== base.n, mudouTexto = texto.trim() !== base.t.trim();
    onConfirmar({ ...base, n: r.nome.trim(), en: mudouNome ? r.nome.trim() : base.en, t: texto.trim(), tr: true,
      ...(mudouTexto || mudouNome ? { orig: undefined } : {}), ...(mudouTexto ? { magias: undefined } : {}), ...(ehAcao ? { grupo: r.grupo } : {}) });
  };
  return <Modal titulo={`${inicial ? 'Editar' : 'Adicionar'} ${ehAcao ? 'ação' : 'característica'}`} onFechar={onFechar} sistema="sistema-dnd" largura={560}
    acoes={<><button type="button" className="btn-secondary" onClick={onFechar}>Cancelar</button><button type="button" className="btn-primary" disabled={!ok} onClick={confirmar}>{inicial ? 'Salvar' : 'Adicionar'}</button></>}>
    <label>Nome<input value={r.nome} maxLength={120} onChange={e => setR({ ...r, nome: e.target.value })}/></label>
    {ehAcao && <div className="cd-grade-campos">
      <label>Grupo<select value={r.grupo} onChange={e => setR({ ...r, grupo: e.target.value as Grupo })}>{SECOES.map(g => <option key={g} value={g}>{rotuloGrupoAcao(g)}</option>)}</select></label>
      <label>Formato<select value={r.formato} onChange={e => setR({ ...r, formato: e.target.value as Rascunho['formato'], texto: e.target.value === 'texto' && !r.texto.trim() ? texto : r.texto })}><option value="ataque">Ataque com arma</option><option value="texto">Texto livre</option></select></label>
    </div>}
    {ataque ? <>
      <label>Arma do catálogo<select value={r.arma} onChange={e => escolherArma(e.target.value)}><option value="">Preencher a partir de uma arma…</option>{armas.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}</select></label>
      <div className="cd-grade-campos">
        <label>Tipo<select value={r.ataque.tipo} onChange={e => campo({ tipo: e.target.value as CamposDeAtaque['tipo'] })}><option value="corpo">Corpo a corpo</option><option value="distancia">À distância</option><option value="ambos">Os dois</option></select></label>
        <label>Bônus de acerto<input inputMode="numeric" value={r.ataque.bonus} onChange={e => campo({ bonus: e.target.value })}/></label>
        <label>Alcance ou distância<input value={r.ataque.alcance} placeholder="1,5 m ou 6/18 m" onChange={e => campo({ alcance: e.target.value })}/></label>
        <label>Dano (fórmula)<input value={r.ataque.dano} placeholder="1d6 + 2" onChange={e => campo({ dano: e.target.value })}/></label>
        <label>Tipo de dano<input value={r.ataque.tipoDeDano} placeholder="perfurante" onChange={e => campo({ tipoDeDano: e.target.value })}/></label>
      </div>
      <label>Descrição adicional<textarea value={r.ataque.descricao ?? ''} maxLength={1000} onChange={e => campo({ descricao: e.target.value })}/></label>
      <p className="muted cd-previa-ataque" aria-label="Texto gerado">{texto}</p>
    </> : <label>Texto<textarea value={r.texto} maxLength={3000} rows={5} onChange={e => setR({ ...r, texto: e.target.value })}/></label>}
  </Modal>;
}

type Alvo = { lista: 'tracos' | 'acoes'; indice?: number; grupo: Grupo };

export function EditorDeHabilidades({ tracos, acoes, criatura, onChange }: { tracos: Monstro['tracos']; acoes: Lista; criatura: Pick<Monstro, 'atributos' | 'nd'>; onChange: (patch: Partial<ConteudoDeHabilidades>) => void }) {
  const [alvo, setAlvo] = useState<Alvo>();
  const listaDe = (l: Alvo['lista']): Lista => (l === 'tracos' ? tracos : acoes);
  const gravar = (l: Alvo['lista'], itens: Lista) => onChange({ [l]: itens });
  const linha = (l: Alvo['lista'], x: Entrada, indice: number) => <li key={indice} className="cd-hab-linha">
    <span className="cd-hab-texto"><strong title={x.n}>{x.n || 'Sem nome'}</strong><small>{resumoDaEntrada(x)}</small></span>
    <button type="button" className="ficha-acao-discreta" aria-label={`Editar ${x.n}`} title="Editar" onClick={() => setAlvo({ lista: l, indice, grupo: grupoDe(x) })}><Pencil size={14} aria-hidden="true"/></button>
    <MenuDeAcoes rotulo={`Ações de ${x.n || 'entrada'}`} acoes={[
      { rotulo: 'Editar', icone: Pencil, acao: () => setAlvo({ lista: l, indice, grupo: grupoDe(x) }) },
      { rotulo: 'Duplicar', icone: Copy, acao: () => { const itens = [...listaDe(l)]; itens.splice(indice + 1, 0, { ...x, n: `${x.n} (cópia)`.slice(0, 120), en: x.en }); gravar(l, itens); } },
      { rotulo: 'Remover', icone: Trash2, perigo: true, separa: true, acao: () => gravar(l, listaDe(l).filter((_, k) => k !== indice)) },
    ]}/>
  </li>;
  const secao = (rotulo: string, l: Alvo['lista'], grupo: Grupo) => {
    const itens = listaDe(l).map((x, indice) => ({ x, indice })).filter(({ x }) => l === 'tracos' || grupoDe(x) === grupo);
    if (l === 'acoes' && grupo === 'LAIR_ACTION' && !itens.length) return null;
    return <section key={rotulo} className="cd-hab-secao" aria-label={rotulo}>
      <header><h4>{rotulo}</h4><button type="button" className="btn-link" aria-label={`Adicionar em ${rotulo}`} onClick={() => setAlvo({ lista: l, grupo })}><Plus size={14} aria-hidden="true"/> Adicionar</button></header>
      {itens.length > 0 && <ul className="cd-hab-lista">{itens.map(({ x, indice }) => linha(l, x, indice))}</ul>}
    </section>;
  };
  const atual = alvo && alvo.indice !== undefined ? listaDe(alvo.lista)[alvo.indice] : undefined;
  return <div className="cd-hab-editor">
    {secao('Características', 'tracos', 'ACTION')}
    {SECOES.map(g => secao(rotuloGrupoAcao(g), 'acoes', g))}
    {alvo && <FormularioDeEntrada key={`${alvo.lista}:${alvo.indice ?? 'novo'}`} inicial={atual} ehAcao={alvo.lista === 'acoes'} grupo={alvo.grupo} criatura={criatura} onFechar={() => setAlvo(undefined)}
      onConfirmar={e => { const itens = [...listaDe(alvo.lista)]; if (alvo.indice === undefined) itens.push(e); else itens[alvo.indice] = e; gravar(alvo.lista, itens); setAlvo(undefined); }}/>}
  </div>;
}
