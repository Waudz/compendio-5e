/** Peças comuns da entrega pelo mestre e da distribuição de loot: quantidade, identificação, aparência, prévia do destinatário e a
 *  consulta dos dados reais (só do mestre, separada da prévia). */
import { Minus, Plus } from 'lucide-react';
import { useState } from 'react';
import { imagemDoItem } from '../ficha/imagensCatalogo';
import { FichaDoExemplar } from './FichaDoExemplar';
import { imagemDoExemplar } from './exemplar';
import './entrega.css';

export function Quantidade({ valor, onChange, max, rotulo = 'Quantidade' }: { valor: string; onChange: (v: string) => void; max: number; rotulo?: string }) {
  const n = Number(valor) || 0, passo = (d: number) => onChange(String(Math.min(max, Math.max(1, n + d))));
  return <span className="entrega-quantidade">
    <button type="button" className="btn-secondary" aria-label={`Diminuir: ${rotulo}`} disabled={n <= 1} onClick={e => { e.preventDefault(); passo(-1); }}><Minus size={13} aria-hidden="true"/></button>
    <input type="number" inputMode="numeric" min={1} max={max} aria-label={rotulo} value={valor} onChange={e => onChange(e.target.value)}/>
    <button type="button" className="btn-secondary" aria-label={`Aumentar: ${rotulo}`} disabled={n >= max} onClick={e => { e.preventDefault(); passo(1); }}><Plus size={13} aria-hidden="true"/></button>
  </span>;
}

export function Identificacao({ oculto, onChange, nome }: { oculto: boolean; onChange: (oculto: boolean) => void; /** Distingue os grupos de linhas diferentes. */ nome: string }) {
  return <span className="entrega-identificacao" role="radiogroup" aria-label={`Identificação${nome ? ` de ${nome}` : ''}`}>
    {([[false, 'Identificado'], [true, 'Não identificado']] as const).map(([v, r]) => <label key={r} className={oculto === v ? 'ativo' : ''}>
      <input type="radio" name={`identificacao-${nome}`} checked={oculto === v} onChange={() => onChange(v)}/> {r}</label>)}
  </span>;
}

/** Aparência do exemplar entregue: preenchida automaticamente, editável e sem alterar o catálogo. `undefined` = a padrão. */
export type Aparencia = { nome?: string; descricao?: string };
export function useAparencia() { return useState<Aparencia>({}); }
export function PersonalizarAparencia({ padrao, valor, onChange, children }: { padrao: { nome: string; descricao: string }; valor: Aparencia; onChange: (a: Aparencia) => void; children?: React.ReactNode }) {
  return <details className="entrega-secao"><summary>Personalizar aparência</summary>
    <label>Nome aparente<input value={valor.nome ?? padrao.nome} maxLength={120} onChange={e => onChange({ ...valor, nome: e.target.value })}/></label>
    <label>Descrição aparente<textarea value={valor.descricao ?? padrao.descricao} maxLength={10000} className="campo-longo" onChange={e => onChange({ ...valor, descricao: e.target.value })}/></label>
    {children}
    <button type="button" className="btn-link" disabled={valor.nome === undefined && valor.descricao === undefined} onClick={() => onChange({})}>Restaurar aparência padrão</button>
  </details>;
}

/** Como o item chega ao inventário do destinatário. Não identificado nunca mostra nada além da aparência. */
export function PreviaDoDestinatario({ itemId, baseItemId, nome, quantidade, oculto, comImagem }: { itemId: string; baseItemId?: string; nome: string; quantidade: number; oculto: boolean; /** A aparência leva a imagem original. */ comImagem: boolean }) {
  const url = oculto && !comImagem ? (baseItemId ? imagemDoItem(baseItemId) : null) : imagemDoExemplar({ itemId, baseItemId });
  return <figure className="entrega-previa" aria-label="Prévia no inventário do destinatário">
    {url ? <img src={url} alt="" onError={e => { e.currentTarget.hidden = true; }}/> : <span aria-hidden="true"/>}
    <figcaption><strong>{nome}</strong><small>×{quantidade}{oculto ? ' · Não identificado' : ''}</small></figcaption>
  </figure>;
}

export function AtributosReais({ itemId, baseItemId }: { itemId: string; baseItemId?: string }) {
  return <details className="entrega-secao"><summary>Atributos e propriedades</summary>
    <FichaDoExemplar item={{ id: 'consulta', itemId, quantity: 1, ...(baseItemId ? { baseItemId } : {}) }}/>
  </details>;
}
