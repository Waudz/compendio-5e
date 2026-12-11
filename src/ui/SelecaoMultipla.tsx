// Seleção múltipla de registros em TODO o Compêndio (listas, grades, inventários, loot, janelas): um texto discreto liga o modo; os
// seletores circulares só aparecem nele; o cartão inteiro marca e desmarca; as ações coletivas são textos numa linha só. Cada tela
// fornece apenas os registros elegíveis (campanha, filtros, permissões) e as ações. Checkboxes de formulário não usam este módulo.
import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import "./ui.css";

export type Selecao = {
  ativa: boolean;
  /** Marcados que continuam elegíveis (o que saiu do filtro não conta nem entra em ações). */ marcados: string[];
  n: number; total: number; todos: boolean;
  entrar: () => void; cancelar: () => void; /** Fim de uma operação: sai do modo de seleção. */ limpar: () => void;
  alternar: (id: string) => void; /** Marca ou desmarca um conjunto de uma vez. */ definirVarios: (ids: readonly string[], marcar: boolean) => void; marcado: (id: string) => boolean;
  marcarTodos: () => void; desmarcarTodos: () => void;
};

/** `escopo`: ao mudar (outra campanha, outro usuário), a seleção é encerrada. O resultado recebe os elegíveis a cada desenho, depois
 *  dos filtros da página (que pode ter retornos antecipados entre o estado e a lista). */
export function useSelecao(escopo: string): (elegiveis: readonly string[]) => Selecao {
  const [estado, setEstado] = useState<{ escopo: string; ids: string[] } | null>(null);
  useEffect(() => { setEstado(null); }, [escopo]);
  const ativa = estado?.escopo === escopo;
  const definir = (ids: string[]) => setEstado({ escopo, ids });
  const sair = () => setEstado(null);
  return elegiveis => {
    const marcados = ativa ? elegiveis.filter(id => estado.ids.includes(id)) : [];
    return {
      ativa, marcados, n: marcados.length, total: elegiveis.length, todos: elegiveis.length > 0 && marcados.length === elegiveis.length,
      entrar: () => definir([]), cancelar: sair, limpar: sair,
      alternar: id => definir(marcados.includes(id) ? marcados.filter(x => x !== id) : [...marcados, id]),
      definirVarios: (ids, marcar) => definir(marcar ? [...new Set([...marcados, ...ids])] : marcados.filter(x => !ids.includes(x))),
      marcado: id => marcados.includes(id),
      marcarTodos: () => definir([...elegiveis]), desmarcarTodos: () => definir([]),
    };
  };
}
/** Atalho para quem já tem a lista de elegíveis na mão. */
export const useSelecaoDe = (elegiveis: readonly string[], escopo = ""): Selecao => useSelecao(escopo)(elegiveis);

/** Seletor circular de um registro (semântica de caixa de seleção). */
export function MarcaDeSelecao({ marcado, onAlternar, rotulo }: { marcado: boolean; onAlternar: () => void; rotulo: string }) {
  return <input type="checkbox" className="sel-circulo" checked={marcado} aria-label={rotulo} onChange={onAlternar}/>;
}
/** No modo de seleção, clicar em qualquer parte do cartão marca ou desmarca; o menu de reticências e o próprio seletor continuam como são. */
export const alternarPeloCartao = (alternar: (() => void) | undefined) => alternar && ((e: MouseEvent<HTMLElement>) => {
  const alvo = e.target as HTMLElement;
  if (!e.currentTarget.contains(alvo) || alvo.closest(".sel-circulo, .item-menu, .cd-card-fim, [aria-haspopup]")) return;
  e.preventDefault(); e.stopPropagation(); alternar();
});

export function BarraDeSelecao({ selecao, acoes, rotulo = "Seleção", entrada = "Selecionar itens", compacta = false }: { /** A entrada na seleção fica a cargo de um botão compacto (BotaoDeSelecao). */ compacta?: boolean; selecao: Selecao; /** Ações coletivas: só aparecem com algo marcado. */ acoes?: ReactNode; rotulo?: string; entrada?: string }) {
  if (!selecao.ativa) return compacta ? null : selecao.total ? <div className="multi-selecao"><button type="button" className="multi-selecao-link entrar" onClick={selecao.entrar}>{entrada}</button></div> : null;
  const n = selecao.n;
  return <div className="multi-selecao ativa" role="group" aria-label={rotulo}>
    <span className="multi-selecao-contagem" role="status">{n} {n === 1 ? "selecionado" : "selecionados"}</span>
    <span className="multi-selecao-acoes">
      {selecao.total > 0 && <button type="button" className="multi-selecao-link" onClick={selecao.todos ? selecao.desmarcarTodos : selecao.marcarTodos}>{selecao.todos ? "Desmarcar todos" : "Selecionar todos"}</button>}
      {n > 0 && acoes}
      <button type="button" className="multi-selecao-link cancelar" onClick={selecao.cancelar}>Cancelar</button>
    </span>
  </div>;
}
