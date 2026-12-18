// Navegação por etapas, compartilhada (criação, edição e subida de nível; reutilizável por outros sistemas): nomes das etapas, situação de
// cada uma, salto direto, progresso e Anterior/Próxima. A composição se adapta à largura do PAINEL: coluna de etapas, conteúdo e resumo
// quando há espaço; uma etapa por vez, com progresso compacto e navegação embaixo, quando não há.
import { AlertCircle, Check, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, type ReactNode, useState } from "react";
import "./etapas.css";

export type EtapaInfo<T extends string = string> = { id: T; nome: string; /** Quantas escolhas faltam nesta etapa. */ pendencias?: number; concluida?: boolean };

export function Etapas<T extends string>({ etapas, atual, onIr, rotulo, sequencial = true, passos = sequencial, semNumeros, resumo, rodape, children }: {
  etapas: EtapaInfo<T>[]; atual: T; onIr: (id: T) => void; rotulo: string;
  /** Mostra Anterior/Próxima e o progresso (criação e subida de nível); na edição as categorias são independentes. */
  sequencial?: boolean;
  /** Mostra Anterior/Próxima no rodapé (por padrão, só quando sequencial); a edição também usa, sem o progresso. */
  passos?: boolean;
  /** A marca mostra só a situação (concluída, pendente ou neutra), sem a posição da etapa. */ semNumeros?: boolean;
  resumo?: ReactNode;
  /** Ação final, na última etapa. */ rodape?: ReactNode; children: ReactNode;
}) {
  const i = Math.max(0, etapas.findIndex(e => e.id === atual)), anterior = etapas[i - 1], proxima = etapas[i + 1];
  const conteudo = useRef<HTMLDivElement>(null), primeira = useRef(true);
  // ao trocar de etapa, o começo dela fica visível (na mesma rolagem do painel)
  useEffect(() => {
    if (primeira.current) { primeira.current = false; return; }
    if (conteudo.current) conteudo.current.scrollTop = 0;
    conteudo.current?.scrollIntoView?.({ block: "nearest" });
    conteudo.current?.focus({ preventScroll: true });
  }, [atual]);
  const marca = (e: EtapaInfo, n: number) => <span className={"etapa-marca" + (e.pendencias ? " pendente" : e.concluida ? " concluida" : "")} aria-hidden="true">{e.pendencias ? <AlertCircle size={13}/> : e.concluida ? <Check size={13}/> : semNumeros ? null : n + 1}</span>;
  return <div className="etapas-raiz">
    <div className="etapas-grade" data-resumo={resumo ? "true" : undefined}>
      <nav className="etapas-nav" aria-label={rotulo}>
        <ol>{etapas.map((e, n) => <li key={e.id}><button type="button" className={e.id === atual ? "atual" : ""} aria-current={e.id === atual ? "step" : undefined} onClick={() => onIr(e.id)}>
          {marca(e, n)}<span className="etapa-nome">{e.nome}</span>{!!e.pendencias && <span className="sr-only">: {e.pendencias} pendência(s)</span>}</button></li>)}</ol>
        <div className="etapas-compacto">
          <label><span>{sequencial ? `Etapa ${i + 1} de ${etapas.length}` : "Categoria"}</span>
            <select aria-label={`${rotulo}: ir para`} value={atual} onChange={e => onIr(e.target.value as T)}>{etapas.map(e => <option key={e.id} value={e.id}>{e.nome}{e.pendencias ? ` (${e.pendencias} pendente)` : ""}</option>)}</select></label>
          {sequencial && <div className="etapas-progresso" role="progressbar" aria-label="Progresso" aria-valuemin={1} aria-valuemax={etapas.length} aria-valuenow={i + 1}><span style={{ width: `${((i + 1) / etapas.length) * 100}%` }}/></div>}
        </div>
      </nav>
      <div className="etapas-principal">
      <div ref={conteudo} className="etapas-conteudo" tabIndex={-1} aria-label={etapas[i]?.nome} role="group">
        {children}
      </div>
      {passos && <div className="etapas-passos">
          <button type="button" className="btn-secondary" disabled={!anterior} onClick={() => anterior && onIr(anterior.id)}><ChevronLeft size={15} aria-hidden="true"/> Anterior</button>
          {proxima ? <button type="button" className="btn-primary" onClick={() => onIr(proxima.id)}>Próxima <ChevronRight size={15} aria-hidden="true"/></button> : rodape}
        </div>}
      </div>
      {resumo && <aside className="etapas-resumo" aria-label="Resumo">{resumo}</aside>}
    </div>
  </div>;
}

/** Grade compacta de escolha única: ícone e nome. A descrição fica ao lado (ou abaixo) da grade. */
export function GradeDeEscolha({ rotulo, opcoes, valor, onEscolher, variantes }: { rotulo: string; valor: string; onEscolher: (id: string) => void; opcoes: { id: string; nome: string; icone?: ReactNode }[]; /** Fileira de sub-raças: botões largos, sem ícone. */ variantes?: boolean }) {
  return <div className={variantes ? "variantes" : "grade-escolha"} role="radiogroup" aria-label={rotulo}>{opcoes.map(o => <button key={o.id} type="button" role="radio" aria-checked={o.id === valor} className={o.id === valor ? "marcado" : ""} onClick={() => onEscolher(o.id)}>
    {o.icone && <span aria-hidden="true">{o.icone}</span>}<span>{o.nome}</span>
  </button>)}</div>;
}

/** Cartões de escolha única (raça, classe, origem): ícone, nome, resumo e seleção evidente. */
export function CartoesDeEscolha({ rotulo, opcoes, valor, onEscolher, recolher = true }: { /** Escolhido, mostra só o resumo com "Alterar". */ recolher?: boolean; rotulo: string; valor: string; onEscolher: (id: string) => void; opcoes: { id: string; nome: string; resumo: string; icone: ReactNode; selo?: string }[] }) {
  const [aberto, setAberto] = useState(false), escolheu = useRef(false);   // depois de escolher, o foco vai para "Alterar"
  const escolhida = opcoes.find(o => o.id === valor);
  if (recolher && escolhida && !aberto) return <div className="escolha-resumo">
    <span className="escolha-icone" aria-hidden="true">{escolhida.icone}</span>
    <span className="escolha-texto"><strong>{escolhida.nome}</strong><small>{escolhida.selo ?? escolhida.resumo}</small></span>
    <button type="button" className="link" autoFocus={escolheu.current} aria-label={"Alterar " + rotulo.toLocaleLowerCase("pt-BR")} onClick={() => setAberto(true)}>Alterar</button>
  </div>;
  return <div className="escolha-cartoes" role="radiogroup" aria-label={rotulo}>{opcoes.map(o => {
    const marcado = o.id === valor;
    return <button key={o.id} type="button" role="radio" aria-checked={marcado} className={"escolha-cartao" + (marcado ? " marcado" : "")} onClick={() => { escolheu.current = true; onEscolher(o.id); setAberto(false); }}>
      <span className="escolha-icone" aria-hidden="true">{o.icone}</span>
      <span className="escolha-texto"><strong>{o.nome}</strong><small>{o.resumo}</small>{o.selo && <small className="escolha-selo">{o.selo}</small>}</span>
      {marcado && <span className="escolha-marcada" aria-hidden="true"><Check size={13}/></span>}
    </button>;
  })}</div>;
}
