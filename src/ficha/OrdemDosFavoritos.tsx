// Ordem dos favoritos: a própria lista `estado.favoritos` é a ordem, então reorganizar não cria dado novo.
import { ArrowDown, ArrowUp } from "lucide-react";
import { comEstado } from "./estadoJogo";
import type { PropsAba } from "./tipos";

export const naOrdemDosFavoritos = <T extends { chave: string }>(lista: T[], favoritos: readonly string[]): T[] =>
  [...lista].sort((a, b) => favoritos.indexOf(a.chave) - favoritos.indexOf(b.chave));

export function OrdemDosFavoritos({ draft, estado, onChange, itens }: Pick<PropsAba, "draft" | "estado" | "onChange"> & { itens: { chave: string; nome: string }[] }) {
  const mover = (i: number, passo: number) => {
    const a = itens[i].chave, b = itens[i + passo].chave;
    onChange(comEstado(draft, { favoritos: estado.favoritos.map(x => (x === a ? b : x === b ? a : x)) }));
  };
  return <ol className="favoritos-ordem">{itens.map((f, i) => <li key={f.chave}><span>{f.nome}</span>
    <button type="button" className="icon-btn" aria-label={`Subir ${f.nome}`} disabled={i === 0} onClick={() => mover(i, -1)}><ArrowUp size={14} aria-hidden="true"/></button>
    <button type="button" className="icon-btn" aria-label={`Descer ${f.nome}`} disabled={i === itens.length - 1} onClick={() => mover(i, 1)}><ArrowDown size={14} aria-hidden="true"/></button>
  </li>)}</ol>;
}
