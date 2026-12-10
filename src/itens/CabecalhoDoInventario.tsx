// Cabeçalho e filtros COMPARTILHADOS de qualquer inventário (personagem, NPC, comércio, recipiente): título, Adicionar, lista/grade,
// busca e categorias. O que muda de um contexto para outro (permissões, preço, carga) fica por conta de quem usa; aqui só há a estrutura.
import { LayoutGrid, List, Plus, X } from "lucide-react";
import type { ReactNode } from "react";
import { srdItem } from "../catalogue/srd-2014-items";
import { idDasRegras } from "../catalogue/srd-2014-items";
import { categoriaDoItem } from "../ficha/estadoJogo";

export type FiltroInv = "todos" | "armas" | "protecao" | "consumiveis" | "outros" | "magicos" | "documentos";
export type VistaInv = "lista" | "grade";
export const FILTROS: [FiltroInv, string][] = [["todos", "Todos"], ["armas", "Armas"], ["protecao", "Armaduras"], ["consumiveis", "Consumíveis"], ["outros", "Equipamentos"], ["magicos", "Mágicos"], ["documentos", "Documentos"]];
const magico = (id: string) => { const r = srdItem(id)?.raridade; return !!r && r !== "mundano"; };

/** Aplica busca e categoria. `nome` e `documento` dependem do contexto (nome identificado, documento ligado ao exemplar). */
const categoriaDoProprio = (c: string) => c === 'arma' ? 'armas' : c === 'armadura' ? 'protecao' : ['pocao', 'alimento', 'pergaminho'].includes(c) ? 'consumiveis' : 'outros';
export function filtrarItens<T extends { itemId: string; baseItemId?: string; proprio?: { categoria: string } }>(itens: readonly T[], o: { texto: string; filtro: FiltroInv; nome: (i: T) => string; documento: (i: T) => unknown }): T[] {
  const termo = o.texto.trim().toLocaleLowerCase("pt-BR");
  return itens.filter(i => (!termo || o.nome(i).toLocaleLowerCase("pt-BR").includes(termo)) && (o.filtro === "todos" || (o.filtro === "documentos" ? !!o.documento(i) : !o.documento(i) && (o.filtro === "magicos" ? magico(i.itemId) : (i.proprio ? categoriaDoProprio(i.proprio.categoria) : categoriaDoItem(idDasRegras(i))) === o.filtro))));
}

export function CabecalhoDoInventario({ titulo = "Inventário", adicionando, onAdicionar, vista, onVista, extra }: {
  titulo?: string;
  /** Sem esta função não há botão Adicionar (quem não pode adicionar não vê o botão). */ onAdicionar?: () => void; adicionando?: boolean;
  vista: VistaInv; onVista: (v: VistaInv) => void; extra?: ReactNode;
}) {
  return <>
    <div className="ficha-titulo"><h2>{titulo}</h2>
      <div className="ficha-barra-itens">
        {onAdicionar && <button type="button" className="ficha-botao" aria-label={adicionando ? "Fechar adição" : "Adicionar item"} aria-expanded={adicionando} onClick={onAdicionar}>{adicionando ? <><X size={13} aria-hidden="true"/> Fechar adição</> : <><Plus size={13} aria-hidden="true"/> Adicionar</>}</button>}
        {extra}
        <span className="ficha-vistas" role="group" aria-label="Exibição do inventário">
          <button type="button" className={"ficha-botao" + (vista === "lista" ? " ativo" : "")} aria-pressed={vista === "lista"} aria-label="Ver em lista" onClick={() => onVista("lista")}><List size={14} aria-hidden="true"/></button>
          <button type="button" className={"ficha-botao" + (vista === "grade" ? " ativo" : "")} aria-pressed={vista === "grade"} aria-label="Ver em grade" onClick={() => onVista("grade")}><LayoutGrid size={14} aria-hidden="true"/></button>
        </span>
      </div></div>
  </>;
}

/** Busca e categorias, logo abaixo do cabeçalho (ou depois da área de adição). */
export function FiltrosDoInventario({ rotuloDaLista = "inventário", texto, onTexto, filtro, onFiltro, filtros = FILTROS }: { rotuloDaLista?: string; texto: string; onTexto: (t: string) => void; filtro: FiltroInv; onFiltro: (f: FiltroInv) => void; filtros?: [FiltroInv, string][] }) {
  return <>
    <input type="search" className="ficha-busca" aria-label={`Buscar no ${rotuloDaLista}`} placeholder={`Buscar no ${rotuloDaLista}...`} value={texto} onChange={e => onTexto(e.target.value)}/>
    <div className="ficha-filtro-acao" role="group" aria-label={`Filtrar ${rotuloDaLista}`}>{filtros.map(([v, r]) => <button key={v} type="button" className={filtro === v ? "ativo" : ""} aria-pressed={filtro === v} onClick={() => onFiltro(v)}>{r}</button>)}</div>
  </>;
}
