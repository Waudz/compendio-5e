/** A folha amarelada das narrativas (Documentos e Diário em leitura). */
import type { ReactNode } from 'react';
import './leitor.css';

export function FolhaDePergaminho({ rotulo, className, children }: { rotulo: string; className?: string; children: ReactNode }) {
  return <section className={'documento-pergaminho' + (className ? ` ${className}` : '')} aria-label={rotulo}><div className="documento-leitura-corpo">{children}</div></section>;
}
