/** Campos de item compartilhados pelo catálogo e pelos itens personalizados: valor com moeda (sempre presentes, sem salto de layout)
 *  e o seletor de imagem. */
import { useRef, useState, type ReactNode } from 'react';
import { ImagePlus, Package, Trash2 } from 'lucide-react';
import { reduzirImagem } from './proprio';
import './campos-item.css';

export function CampoDeValor<M extends string>({ valor, moeda, moedas, onValor, onMoeda }: {
  valor: string; moeda: M; moedas: readonly (readonly [M, string])[]; onValor: (v: string) => void; onMoeda: (m: M) => void;
}) {
  return <div className="campo-valor">
    <label>Valor (cada)<input inputMode="decimal" value={valor} placeholder="—" onChange={e => onValor(e.target.value.replace(/[^\d.,]/g, ''))}/></label>
    <label>Moeda<select value={moeda} disabled={!valor.trim()} onChange={e => onMoeda(e.target.value as M)}>{moedas.map(([v, r]) => <option key={v} value={v}>{r}</option>)}</select></label>
  </div>;
}

export function SeletorDeImagem({ imagem, icone, lado, onChange }: { imagem?: string; icone?: ReactNode; lado?: number; onChange: (imagem: string | undefined) => void }) {
  const arquivo = useRef<HTMLInputElement>(null), [erro, setErro] = useState('');
  const escolher = (f: File | undefined) => {
    if (!f) return;
    setErro('');
    reduzirImagem(f, lado).then(onChange, () => setErro('Não foi possível usar essa imagem.'));
  };
  return <div className="campo-imagem">
    <span className="campo-imagem-previa">{imagem ? <img src={imagem} alt="Imagem escolhida"/> : icone ?? <Package aria-hidden="true"/>}</span>
    <button type="button" className="btn-secondary" onClick={() => arquivo.current?.click()}><ImagePlus size={14} aria-hidden="true"/> {imagem ? 'Alterar imagem' : 'Adicionar imagem'}</button>
    {imagem && <button type="button" className="btn-link" onClick={() => onChange(undefined)}><Trash2 size={14} aria-hidden="true"/> Remover</button>}
    <input ref={arquivo} type="file" accept="image/*" hidden aria-label="Imagem do item" onChange={e => { escolher(e.target.files?.[0]); e.target.value = ''; }}/>
    {erro && <p role="alert">{erro}</p>}
  </div>;
}
