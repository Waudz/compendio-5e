/** Campo de formulário padrão: rótulo clicável, o controle e, se houver, o erro ao lado (anunciado ao leitor de tela).
 *  O controle (`input`, `select`, `textarea`) vem como filho e herda o estilo global de `src/style.css`. */
import { useId, type ReactNode } from "react";

export function Campo({ rotulo, erro, ajuda, children }: { rotulo: string; erro?: string; ajuda?: string; children: ReactNode }) {
  const id = useId();
  return <label className="campo">
    <span>{rotulo}</span>
    {children}
    {ajuda && !erro && <small className="muted" id={`${id}-ajuda`}>{ajuda}</small>}
    {erro && <small className="campo-erro" role="alert" id={`${id}-erro`}>{erro}</small>}
  </label>;
}
