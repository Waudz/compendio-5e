/** Seletor de uma opção quando o `<select>` nativo não basta: opções destacadas aparecem em itálico com um pequeno ícone. */
import { ChevronDown } from 'lucide-react';
import type { KeyboardEvent, ReactNode } from 'react';
import { Flutuante } from './Flutuante';
import './ui.css';

export type OpcaoDeLista = { valor: string; rotulo: string; /** Itálico e ícone. */ destaque?: boolean; desabilitada?: boolean; motivo?: string };

const mover = (e: KeyboardEvent<HTMLDivElement>) => {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  e.preventDefault();
  const itens = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
  const i = itens.indexOf(document.activeElement as HTMLButtonElement);
  itens[(i + (e.key === 'ArrowDown' ? 1 : -1) + itens.length) % itens.length]?.focus();
};

export function SeletorDeLista({ rotulo, valor, opcoes, onChange, icone, vazio = '—' }: {
  rotulo: string; valor: string; opcoes: readonly OpcaoDeLista[]; onChange: (v: string) => void; /** Ícone das opções destacadas. */ icone?: ReactNode; vazio?: string;
}) {
  const atual = opcoes.find(o => o.valor === valor);
  const conteudo = (o: OpcaoDeLista) => o.destaque ? <><em>{o.rotulo}</em>{icone}</> : <span>{o.rotulo}</span>;
  return <Flutuante rotulo={rotulo} alinhar="esquerda" gatilho={({ aberto, alternar, ref }) =>
    <button ref={ref} type="button" className="seletor-lista" aria-label={rotulo} aria-haspopup="listbox" aria-expanded={aberto} onClick={alternar}>
      <span className="seletor-lista-valor">{atual ? conteudo(atual) : vazio}</span><ChevronDown size={14} aria-hidden="true"/></button>}>
    {fechar => <div className="seletor-lista-opcoes" role="listbox" aria-label={rotulo} onKeyDown={mover}>
      {[{ valor: '', rotulo: vazio } as OpcaoDeLista, ...opcoes].map(o => <button key={o.valor} type="button" role="option" aria-selected={o.valor === valor}
        autoFocus={o.valor === valor} disabled={o.desabilitada} title={o.desabilitada ? o.motivo : undefined} onClick={() => { onChange(o.valor); fechar(); }}>{conteudo(o)}</button>)}
    </div>}
  </Flutuante>;
}
