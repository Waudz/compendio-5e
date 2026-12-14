// Condições ativas, iguais na ficha e na Iniciativa: o nome abre a descrição num popover ancorado (nunca muda o layout), o X remove e o
// botão de adicionar fica sempre no fim da própria área.
import { Plus, X } from "lucide-react";
import type { CSSProperties } from "react";
import { CONDICOES_5E, CONDICOES_TEXTO, EFEITOS_DE_MESA } from "../rules/condicoes-5e";
import { Flutuante } from "./Flutuante";
import "./combate.css";

const matiz = (k: string) => { let h = 0; for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };

export function Condicoes({ ativas, onAlternar, de, semExaustao = false, somenteLeitura = false }: {
  ativas: readonly string[]; onAlternar: (nome: string, ativa: boolean) => void; /** De quem (rótulos na Iniciativa). */ de?: string;
  /** Com exaustão controlada por níveis, ela não é oferecida como condição solta. */ semExaustao?: boolean; somenteLeitura?: boolean;
}) {
  const doNome = de ? ` de ${de}` : "";
  const textos = { ...CONDICOES_TEXTO, ...EFEITOS_DE_MESA };
  const opcoes = [...CONDICOES_5E, ...Object.keys(EFEITOS_DE_MESA)].filter(c => !(semExaustao && c === "Exaustão"));
  return <div className="condicoes" role="group" aria-label={`Condições${doNome}`}>
    {ativas.map(c => <span key={c} className="condicao" style={{ "--h": matiz(c) } as CSSProperties}>
      <Flutuante rotulo={`Condição ${c}`} alinhar="esquerda" gatilho={({ aberto, alternar, ref }) =>
          <button ref={ref} type="button" className="condicao-nome" aria-label={`Ver a condição ${c}`} aria-expanded={aberto} onClick={alternar}>{c}</button>}>
        {() => <div className="condicao-texto"><strong>{c}</strong><p>{textos[c] ?? "Sem descrição cadastrada."}</p></div>}
      </Flutuante>
      {!somenteLeitura && <button type="button" className="condicao-x" aria-label={`Remover condição ${c}${doNome}`} onClick={() => onAlternar(c, false)}><X size={12} aria-hidden="true"/></button>}
    </span>)}
    {!somenteLeitura && <Flutuante rotulo={`Adicionar condição${doNome}`} alinhar="esquerda" gatilho={({ aberto, alternar, ref }) =>
        <button ref={ref} type="button" className="combate-botao" aria-label={de ? `Adicionar condição a ${de}` : "Condições +: adicionar condição"} aria-expanded={aberto} onClick={alternar}><Plus size={13} aria-hidden="true"/> Condição</button>}>
      {() => <div className="condicoes-lista" role="group" aria-label="Escolher condição">{opcoes.map(c => <label key={c} title={textos[c]}><input type="checkbox" checked={ativas.includes(c)} onChange={e => onAlternar(c, e.target.checked)}/> {c}</label>)}</div>}
    </Flutuante>}
  </div>;
}
