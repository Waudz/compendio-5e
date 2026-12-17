// Cabeçalho e filtros COMPARTILHADOS de qualquer inventário (personagem, NPC, comércio, recipiente): título, Adicionar, lista/grade,
// busca e categorias. O que muda de um contexto para outro (permissões, preço, carga) fica por conta de quem usa; aqui só há a estrutura.
import { LayoutGrid, List, Plus, X } from "lucide-react";
import type { ReactNode } from "react";
import { MenuDeOrdem } from "../compendio/ComponentesCategoria";
import { ORDENS_DO_INVENTARIO, type OrdemInv } from "./ordenacao";
import { srdItem } from "../catalogue/srd-2014-items";
import { idDasRegras } from "../catalogue/srd-2014-items";
import { CATEGORIAS_DA_MESA, categoriaDaMesa, nomeDaCategoria } from "../catalogue/categorias-de-item";

/** "todos", "magicos", "documentos" ou o identificador de uma categoria. */
export type FiltroInv = string;
export type VistaInv = "lista" | "grade";
export const FILTROS: [FiltroInv, string][] = [["todos", "Todos"], ...CATEGORIAS_DA_MESA.map(c => [c, nomeDaCategoria(c)] as [FiltroInv, string]), ["magicos", "Mágicos"], ["documentos", "Documentos"]];
const magico = (i: { itemId: string; raridade?: string }) => { const r = i.raridade ?? srdItem(i.itemId)?.raridade; return !!r && r !== "mundano"; };

/** Aplica busca e categoria. `nome` e `documento` dependem do contexto (nome identificado, documento ligado ao exemplar). */
type ComCategoria = { itemId: string; baseItemId?: string; proprio?: { categoria: string } };
const categoriaDoExemplar = (i: ComCategoria) => i.proprio ? categoriaDaMesa({ categoria: i.proprio.categoria }) : categoriaDaMesa(srdItem(idDasRegras(i)) ?? { categoria: "outro" });
/** Cavalos, carroças e afins só ficam no inventário do grupo: nunca vão para o de um personagem. */
const NAO_CARREGAVEL = new Set(["camel", "donkey", "elephant", "mastiff", "mule", "pony", "horse-draft", "horse-riding", "warhorse", "carriage", "cart", "chariot", "wagon", "sled", "rowboat", "keelboat", "longship", "galley", "sailing-ship", "warship"]);
/** Animais e veículos (selas, arreios e ração, não). */
export const ehMontaria = (i: ComCategoria) => categoriaDoExemplar(i) === "montaria-veiculo" && NAO_CARREGAVEL.has(idDasRegras(i));
export const AVISO_MONTARIA = "Montarias e veículos ficam só no inventário do grupo.";
export function filtrarItens<T extends ComCategoria>(itens: readonly T[], o: { texto: string; filtro: FiltroInv; nome: (i: T) => string; documento: (i: T) => unknown }): T[] {
  const termo = o.texto.trim().toLocaleLowerCase("pt-BR");
  return itens.filter(i => (!termo || o.nome(i).toLocaleLowerCase("pt-BR").includes(termo)) && (o.filtro === "todos" || (o.filtro === "documentos" ? !!o.documento(i) : !o.documento(i) && (o.filtro === "magicos" ? magico(i) : categoriaDoExemplar(i) === o.filtro))));
}

export function CabecalhoDoInventario({ titulo = "Inventário", adicionando, onAdicionar, vista, onVista, extra, ordem, onOrdem, semOrdens = [] }: {
  titulo?: string;
  /** Sem esta função não há botão Adicionar (quem não pode adicionar não vê o botão). */ onAdicionar?: () => void; adicionando?: boolean;
  vista: VistaInv; onVista: (v: VistaInv) => void; extra?: ReactNode;
  ordem?: OrdemInv; onOrdem?: (v: OrdemInv) => void; /** Ordens que não fazem sentido neste inventário. */ semOrdens?: OrdemInv[];
}) {
  return <>
    <div className="ficha-titulo"><h2>{titulo}</h2>
      <div className="ficha-barra-itens">
        {onAdicionar && <button type="button" className="ficha-botao" aria-label={adicionando ? "Fechar adição" : "Adicionar item"} aria-expanded={adicionando} onClick={onAdicionar}>{adicionando ? <><X size={13} aria-hidden="true"/> Fechar adição</> : <><Plus size={13} aria-hidden="true"/> Adicionar</>}</button>}
        {extra}
        {ordem && onOrdem && <MenuDeOrdem opcoes={ORDENS_DO_INVENTARIO.filter(o => !semOrdens.includes(o.value))} valor={ordem} onEscolher={v => onOrdem(v as OrdemInv)}/>}
        <span className="ficha-vistas" role="group" aria-label="Exibição do inventário">
          <button type="button" className={"ficha-botao" + (vista === "lista" ? " ativo" : "")} aria-pressed={vista === "lista"} aria-label="Ver em lista" onClick={() => onVista("lista")}><List size={14} aria-hidden="true"/></button>
          <button type="button" className={"ficha-botao" + (vista === "grade" ? " ativo" : "")} aria-pressed={vista === "grade"} aria-label="Ver em grade" onClick={() => onVista("grade")}><LayoutGrid size={14} aria-hidden="true"/></button>
        </span>
      </div></div>
  </>;
}

/** Busca e categorias, logo abaixo do cabeçalho (ou depois da área de adição). */
export function FiltrosDoInventario({ rotuloDaLista = "inventário", texto, onTexto, filtro, onFiltro, itens, categoriasDeServico = [], documento }: { rotuloDaLista?: string; texto: string; onTexto: (t: string) => void; filtro: FiltroInv; onFiltro: (f: FiltroInv) => void; /** Só as categorias que existem na lista viram botão. */ itens: readonly ComCategoria[]; categoriasDeServico?: string[]; /** Diz se o item é um documento; sem isto o filtro Documentos não aparece. */ documento?: (i: any) => unknown }) {
  const presentes = new Set(itens.map(categoriaDoExemplar));
  const comMagicos = itens.some(i => magico(i as { itemId: string; raridade?: string })), comDocumentos = !!documento && itens.some(i => documento(i));
  const filtros = FILTROS.filter(([v]) => v === "todos" || v === filtro || (v === "magicos" ? comMagicos : v === "documentos" ? comDocumentos : presentes.has(v)));
  for (const c of [...new Set(categoriasDeServico)]) filtros.push(["servico:" + c, c]);
  return <>
    <input type="search" className="ficha-busca" aria-label={`Buscar no ${rotuloDaLista}`} placeholder={`Buscar no ${rotuloDaLista}...`} value={texto} onChange={e => onTexto(e.target.value)}/>
    <div className="ficha-filtro-acao" role="group" aria-label={`Filtrar ${rotuloDaLista}`}>{filtros.map(([v, r]) => <button key={v} type="button" className={filtro === v ? "ativo" : ""} aria-pressed={filtro === v} onClick={() => onFiltro(v)}>{r}</button>)}</div>
  </>;
}
