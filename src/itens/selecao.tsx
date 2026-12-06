/** Seleção múltipla das listas de origem (estoques, recipientes, inventários, loot): discreta, sem atrapalhar o clique que abre os detalhes. */
import { useState, type ReactNode } from "react";
import "./movimentacao.css";

export type Selecao = { marcados: ReadonlySet<string>; n: number; todos: boolean; alternar: (id: string) => void; marcarTodos: () => void; limpar: () => void; marcado: (id: string) => boolean };
/** `ids` são os registros que podem ser marcados agora; o que saiu da lista (vendido, retirado) deixa de contar sozinho. */
export function useSelecao(ids: readonly string[]): Selecao {
  const [bruto, setBruto] = useState<ReadonlySet<string>>(new Set());
  const marcados = new Set(ids.filter(i => bruto.has(i)));
  return {
    marcados, n: marcados.size, todos: ids.length > 0 && marcados.size === ids.length, marcado: id => marcados.has(id),
    alternar: id => setBruto(s => { const novo = new Set([...s].filter(x => ids.includes(x))); if (novo.has(id)) novo.delete(id); else novo.add(id); return novo; }),
    marcarTodos: () => setBruto(new Set(ids)), limpar: () => setBruto(new Set()),
  };
}

export function CaixaDeSelecao({ marcado, onAlternar, rotulo }: { marcado: boolean; onAlternar: () => void; rotulo: string }) {
  return <label className="sel-caixa" onClick={e => e.stopPropagation()}><input type="checkbox" checked={marcado} aria-label={rotulo} onChange={onAlternar}/></label>;
}

/** "Selecionar todos" e, havendo seleção, a contagem e as ações da origem. */
export function BarraDeSelecao({ sel, total, vocabulo, children }: { sel: Selecao; total: number; vocabulo: [string, string]; children?: ReactNode }) {
  if (total === 0) return null;
  const nome = (n: number) => (n === 1 ? vocabulo[0] : vocabulo[1]);
  return sel.n === 0
    ? <div className="sel-topo"><label className="sel-todos"><input type="checkbox" checked={false} aria-label={`Selecionar todos: ${nome(2)}`} onChange={sel.marcarTodos}/> Selecionar {nome(2)}</label></div>
    : <div className="sel-barra" role="toolbar" aria-label="Ações da seleção">
      <span className="sel-contagem" role="status">{sel.n} {sel.n === 1 ? "selecionado" : "selecionados"}</span>
      {!sel.todos && <button type="button" className="btn-link" onClick={sel.marcarTodos}>Selecionar todos</button>}
      {children}
      <button type="button" className="btn-link" onClick={sel.limpar}>Limpar seleção</button>
    </div>;
}
