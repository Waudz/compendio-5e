/** Barra de busca e filtros compartilhada pelas páginas de categoria: busca, Filtros, ordenação, visão e seleção na mesma linha;
 *  os filtros ativos aparecem como chips removíveis logo abaixo. Cada categoria só declara seus filtros. */
import { LayoutGrid, List, ListChecks, SlidersHorizontal, X } from "lucide-react";
import { Fragment, useRef, useState, type ReactNode } from "react";
import { MenuDeOrdem } from "./MenuDeOrdem";
import { useFecharMenu } from "../useFecharMenu";
import "./barraDeFiltros.css";

/** Um filtro de escolha única; `padrao` é o valor sem filtro. */
export type FiltroDeEscolha = { id: string; rotulo: string; valor: string; padrao: string; opcoes: [string, string][]; aoMudar: (v: string) => void; oculto?: boolean; /** Título da divisão do painel em que o filtro aparece. */ secao?: string };
/** Um filtro com controle próprio (ex.: local); `texto` é o que o chip mostra quando ativo. */
export type FiltroPersonalizado = { id: string; rotulo: string; texto?: string; controle: ReactNode; limpar: () => void; secao?: string; oculto?: boolean; /** O próprio controle já traz o rótulo (caixa de marcar): o painel não o repete acima. */ rotuloNoControle?: boolean };

export function BarraDeFiltros({ busca, aoBuscar, rotuloBusca, placeholder, filtros = [], personalizados = [], ordem, aoOrdenar, opcoesDeOrdem, visao, aoVisao, selecao, barraDeSelecao }: {
  busca: string; aoBuscar: (v: string) => void; rotuloBusca: string; placeholder?: string;
  filtros?: FiltroDeEscolha[]; personalizados?: FiltroPersonalizado[];
  /** Sem ordenação a escolher (ex.: encontros, que seguem a ordem da campanha), o menu não aparece. */ ordem?: string; aoOrdenar?: (v: string) => void; opcoesDeOrdem?: { value: string; label: string }[];
  /** Sem `aoVisao` (ex.: histórico), a troca lista/grade não aparece. */ visao?: "lista" | "grade"; aoVisao?: (v: "lista" | "grade") => void;
  /** Ação compacta de seleção múltipla, na linha. */ selecao?: ReactNode;
  /** Barra da seleção ativa, abaixo da linha. */ barraDeSelecao?: ReactNode;
}) {
  const [aberto, setAberto] = useState(false), painel = useRef<HTMLDivElement>(null), gatilho = useRef<HTMLButtonElement>(null);
  // janelas abertas a partir do painel (ex.: escolher o local) não contam como clique fora
  const dentro = useRef({ contains: (n: Node) => !!painel.current?.contains(n) || !!(n as Element).closest?.(".modal-fundo") } as HTMLElement);
  useFecharMenu(aberto, dentro, gatilho, () => setAberto(false));
  personalizados = personalizados.filter(p => !p.oculto);
  const visiveis = filtros.filter(f => !f.oculto), ativos = visiveis.filter(f => f.valor !== f.padrao), ativosExtras = personalizados.filter(p => !!p.texto);
  const total = ativos.length + ativosExtras.length;
  const opcoes = opcoesDeOrdem ?? [{ value: "nome", label: "Nome A–Z" }, { value: "inverso", label: "Nome Z–A" }];
  const campos = [
    ...visiveis.map(f => ({ chave: "f:" + f.id, secao: f.secao, no: <label className="barra-filtros-campo"><span>{f.rotulo}</span>
      <select aria-label={`Filtrar por ${f.rotulo.toLowerCase()}`} value={f.valor} onChange={e => f.aoMudar(e.target.value)}>{f.opcoes.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label> })),
    ...personalizados.map(p => ({ chave: "p:" + p.id, secao: p.secao, no: <div className={"barra-filtros-campo" + (p.rotuloNoControle ? " check" : "")}>{!p.rotuloNoControle && <span>{p.rotulo}</span>}{p.controle}</div> }))].sort((a, b) => (a.secao ?? "").localeCompare(b.secao ?? ""));
  const limparTudo = () => { for (const f of ativos) f.aoMudar(f.padrao); for (const p of ativosExtras) p.limpar(); };
  return <div className="barra-filtros">
    <div className="barra-filtros-linha">
      {selecao}
      <label className="barra-filtros-busca"><span className="sr-only">{rotuloBusca}</span><input type="search" value={busca} placeholder={placeholder ?? "Pesquisar…"} onChange={e => aoBuscar(e.target.value)}/></label>
      {(visiveis.length > 0 || personalizados.length > 0) && <span className="barra-filtros-menu">
        <button ref={gatilho} type="button" className={"barra-filtros-botao" + (total ? " ativo" : "")} aria-haspopup="true" aria-expanded={aberto} aria-label={total ? `Filtros (${total} ativos)` : "Filtros"} onClick={() => setAberto(a => !a)}>
          <SlidersHorizontal size={15} aria-hidden="true"/><span className="barra-filtros-texto">Filtros</span>{total > 0 && <span className="barra-filtros-contagem" aria-hidden="true">{total}</span>}</button>
        {aberto && <div ref={painel} className="barra-filtros-painel" role="group" aria-label="Filtros">
          {campos.map((c, i) => <Fragment key={c.chave}>{c.secao && c.secao !== campos[i - 1]?.secao && <p className="barra-filtros-secao">{c.secao}</p>}{c.no}</Fragment>)}
          {total > 0 && <button type="button" className="btn-link" onClick={limparTudo}>Limpar filtros</button>}
        </div>}
      </span>}
      {aoOrdenar && <MenuDeOrdem opcoes={opcoes} valor={ordem ?? ""} onEscolher={aoOrdenar}/>}
      {aoVisao && <span role="group" aria-label="Visualização" className="barra-filtros-visao"><button type="button" className="barra-filtros-icone" aria-label={visao === "grade" ? "Visualizar em lista" : "Visualizar em grade"} title={visao === "grade" ? "Visualizar em lista" : "Visualizar em grade"} onClick={() => aoVisao(visao === "grade" ? "lista" : "grade")}>{visao === "grade" ? <List size={16}/> : <LayoutGrid size={16}/>}</button></span>}
    </div>
    {total > 0 && <ul className="barra-filtros-chips" aria-label="Filtros ativos">
      {ativos.map(f => <li key={f.id}><button type="button" className="chip-filtro" aria-label={`Remover filtro ${f.rotulo}: ${f.opcoes.find(o => o[0] === f.valor)?.[1]}`} onClick={() => f.aoMudar(f.padrao)}>{f.rotulo}: {f.opcoes.find(o => o[0] === f.valor)?.[1]}<X size={12} aria-hidden="true"/></button></li>)}
      {ativosExtras.map(p => <li key={p.id}><button type="button" className="chip-filtro" aria-label={`Remover filtro ${p.rotulo}: ${p.texto}`} onClick={p.limpar}>{p.rotulo}: {p.texto}<X size={12} aria-hidden="true"/></button></li>)}
      <li><button type="button" className="btn-link" onClick={limparTudo}>Limpar tudo</button></li>
    </ul>}
    {barraDeSelecao}
  </div>;
}

/** Botão compacto que liga a seleção múltipla (só com algo a selecionar). */
export function BotaoDeSelecao({ rotulo, aoEntrar }: { rotulo: string; aoEntrar: () => void }) {
  return <button type="button" className="barra-filtros-icone" aria-label={rotulo} title={rotulo} onClick={aoEntrar}><ListChecks size={16} aria-hidden="true"/></button>;
}
