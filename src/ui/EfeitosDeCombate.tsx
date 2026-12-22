// Efeitos de combate (Queimando, Bênção, Concentração…) de um combatente: lista pronta e efeitos personalizados, com origem, CD e prazo em
// rodadas. Mesmo desenho das condições: o nome abre a explicação num popover, o X remove, e o botão de adicionar fica no fim da área.
import { Minus, Plus, X } from "lucide-react";
import { useState, type CSSProperties } from "react";
import type { EfeitoCombate } from "../combate";
import { EFEITOS_PRONTOS, EFEITO_PRONTO } from "../rules/efeitos-combate-5e";
import { Botao } from "./Botao";
import { Campo } from "./Campo";
import { Flutuante } from "./Flutuante";
import "./combate.css";

const PERSONALIZADO = "__personalizado";
const matiz = (k: string) => { let h = 0; for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
const inteiro = (v: string) => { const n = Number(v); return v.trim() !== "" && Number.isSafeInteger(n) ? n : undefined; };
const rodadas = (n: number) => `${n} ${n === 1 ? "rodada" : "rodadas"}`;

export function EfeitosDeCombate({ efeitos, de, onAplicar, onRemover, onPrazo, somenteLeitura = false }: {
  efeitos: readonly EfeitoCombate[]; de?: string; onAplicar: (e: Omit<EfeitoCombate, "id">) => void; onRemover: (id: string) => void;
  /** Soma ou subtrai rodadas de um efeito com prazo. */ onPrazo?: (id: string, delta: number) => void; somenteLeitura?: boolean;
}) {
  const doNome = de ? ` de ${de}` : "";
  return <div className="condicoes efeitos" role="group" aria-label={`Efeitos de combate${doNome}`}>
    {efeitos.map(x => <span key={x.id} className="condicao efeito" style={{ "--h": matiz(x.nome) } as CSSProperties}>
      <Flutuante rotulo={`Efeito ${x.nome}`} alinhar="esquerda" gatilho={({ aberto, alternar, ref }) =>
          <button ref={ref} type="button" className="condicao-nome" aria-label={`Ver o efeito ${x.nome}`} aria-expanded={aberto} onClick={alternar}>{x.nome}{x.restantes !== undefined && <small className="efeito-prazo"> {x.restantes} rod.</small>}</button>}>
        {() => <div className="condicao-texto">
          <strong>{x.nome}</strong>
          <p className="muted">{[x.origem && `Origem: ${x.origem}`, x.cd && `CD ${x.cd}`, x.restantes !== undefined ? `${rodadas(x.restantes)} restantes` : "Sem prazo"].filter(Boolean).join(" · ")}</p>
          <p>{x.nota ?? EFEITO_PRONTO[x.nome]?.texto ?? "Sem descrição."}</p>
          {!somenteLeitura && x.restantes !== undefined && onPrazo && <div className="pv-temp-linha">
            <button type="button" className="combate-botao" aria-label={`Menos uma rodada de ${x.nome}`} onClick={() => onPrazo(x.id, -1)}><Minus size={14} aria-hidden="true"/></button>
            <span>{rodadas(x.restantes)}</span>
            <button type="button" className="combate-botao" aria-label={`Mais uma rodada de ${x.nome}`} onClick={() => onPrazo(x.id, 1)}><Plus size={14} aria-hidden="true"/></button>
          </div>}
        </div>}
      </Flutuante>
      {!somenteLeitura && <button type="button" className="condicao-x" aria-label={`Remover efeito ${x.nome}${doNome}`} onClick={() => onRemover(x.id)}><X size={12} aria-hidden="true"/></button>}
    </span>)}
    {!somenteLeitura && <Flutuante rotulo={`Adicionar efeito${doNome}`} alinhar="esquerda" gatilho={({ aberto, alternar, ref }) =>
        <button ref={ref} type="button" className="combate-botao" aria-label={de ? `Adicionar efeito a ${de}` : "Adicionar efeito"} aria-expanded={aberto} onClick={alternar}><Plus size={13} aria-hidden="true"/> Efeito</button>}>
      {fechar => <FormularioDeEfeito de={de} onAplicar={e => { onAplicar(e); fechar(); }}/>}
    </Flutuante>}
  </div>;
}

function FormularioDeEfeito({ de, onAplicar }: { de?: string; onAplicar: (e: Omit<EfeitoCombate, "id">) => void }) {
  const [escolha, setEscolha] = useState(EFEITOS_PRONTOS[0].nome), [nome, setNome] = useState(""), [origem, setOrigem] = useState(""), [cd, setCd] = useState(""), [prazo, setPrazo] = useState(String(EFEITOS_PRONTOS[0].rodadas ?? "")), [nota, setNota] = useState("");
  const custom = escolha === PERSONALIZADO, modelo = custom ? undefined : EFEITO_PRONTO[escolha];
  const escolher = (v: string) => { setEscolha(v); setPrazo(String(EFEITO_PRONTO[v]?.rodadas ?? "")); };
  const nomeFinal = custom ? nome.trim() : escolha, valido = !!nomeFinal && (prazo.trim() === "" || (inteiro(prazo) ?? 0) >= 1) && (cd.trim() === "" || (inteiro(cd) ?? 0) >= 1);
  return <form className="efeito-form" aria-label={`Novo efeito${de ? ` de ${de}` : ""}`} onSubmit={e => { e.preventDefault(); if (!valido) return;
    onAplicar({ nome: nomeFinal, ...(origem.trim() ? { origem: origem.trim() } : {}), ...(inteiro(cd) ? { cd: inteiro(cd) } : {}), ...(inteiro(prazo) ? { restantes: inteiro(prazo) } : {}), ...(custom && nota.trim() ? { nota: nota.trim() } : {}), ...(custom ? { personalizado: true as const } : {}) }); }}>
    <Campo rotulo="Efeito"><select value={escolha} onChange={e => escolher(e.target.value)}>
      {EFEITOS_PRONTOS.map(m => <option key={m.nome} value={m.nome}>{m.nome}</option>)}<option value={PERSONALIZADO}>Personalizado…</option></select></Campo>
    {custom ? <>
      <Campo rotulo="Nome"><input value={nome} maxLength={40} onChange={e => setNome(e.target.value)} required/></Campo>
      <Campo rotulo="O que faz (opcional)"><textarea value={nota} maxLength={300} rows={3} onChange={e => setNota(e.target.value)}/></Campo></>
      : <p className="muted efeito-texto">{modelo?.texto}</p>}
    <Campo rotulo="Origem"><input value={origem} maxLength={60} placeholder="Magia ou criatura" onChange={e => setOrigem(e.target.value)}/></Campo>
    <div className="efeito-linha">
      {(custom || modelo?.comCd) && <Campo rotulo="CD"><input inputMode="numeric" value={cd} onChange={e => setCd(e.target.value)}/></Campo>}
      <Campo rotulo="Rodadas"><input inputMode="numeric" value={prazo} placeholder="Sem prazo" onChange={e => setPrazo(e.target.value)}/></Campo>
    </div>
    <Botao type="submit" variante="primario" disabled={!valido}>Aplicar</Botao>
  </form>;
}
