// Dano, cura e PV temporários: o mesmo controle na ficha do personagem e na ficha da criatura em jogo.
import { Minus, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { avisosDeDano } from "../vitais/regrasDeDano";
import { avisarAtencao } from "./aviso";
import { PvTemporarios } from "./PvTemporarios";
import { Flutuante } from "./Flutuante";

export type AcaoDePv = { tipo: "dano" | "temporarios"; valor: number } | { tipo: "cura" | "definir"; valor: number; maximo: number };
/** Campo vazio vale 1 ao executar uma ação. */
export function AjusteDePv({ pv, temp, maximo, concentracao = "", comDefinir = false, onAcao }: { pv: number; temp: number; maximo: number; concentracao?: string; /** Permite escrever direto os PV atuais (NPC e criatura em jogo). */ comDefinir?: boolean; onAcao: (a: AcaoDePv) => void }) {
  const [valor, setValor] = useState("1");
  const n = valor.trim() === "" ? 1 : Number(valor), inteiro = Number.isSafeInteger(n) && n >= 0 && n <= 999, valido = inteiro && n > 0;
  const aplicar = (a: AcaoDePv) => {
    const consequencias = a.tipo === "dano" ? avisosDeDano(pv, temp, maximo, a.valor, concentracao) : [];
    if (consequencias.length) avisarAtencao(consequencias.join(" "));
    onAcao(a); setValor("1");
  };
  return <form className="ficha-vida-ajuste" onSubmit={e => e.preventDefault()}>
    <button type="button" className="ficha-passo dano" disabled={!valido} aria-label="Aplicar dano" title="Aplicar dano" onClick={() => aplicar({ tipo: "dano", valor: n })}><Minus size={16} aria-hidden="true"/></button>
    <input type="number" inputMode="numeric" min={0} max={999} placeholder="1" aria-label="Quantidade de pontos de vida" value={valor} onFocus={e => e.target.select()} onChange={e => setValor(e.target.value)} onBlur={() => { if (!inteiro) setValor("1"); }}/>
    <button type="button" className="ficha-passo cura" disabled={!valido} aria-label="Curar" title="Curar (até o máximo)" onClick={() => aplicar({ tipo: "cura", valor: n, maximo })}><Plus size={16} aria-hidden="true"/></button>
    <PvTemporarios atual={temp} onDefinir={valor => aplicar({ tipo: "temporarios", valor })}/>
    {comDefinir && <PvAtuais atual={pv} maximo={maximo} onDefinir={valor => onAcao({ tipo: "definir", valor, maximo })}/>}
  </form>;
}

function PvAtuais({ atual, maximo, onDefinir }: { atual: number; maximo: number; onDefinir: (valor: number) => void }) {
  const [v, setV] = useState("");
  const n = Number(v), valido = v.trim() !== "" && Number.isInteger(n) && n >= 0 && n <= maximo;
  return <Flutuante rotulo="Definir PV atuais" gatilho={({ aberto, alternar, ref }) =>
      <button ref={ref} type="button" className="combate-botao" aria-label="Definir PV atuais" title="Definir PV atuais" aria-expanded={aberto} onClick={alternar}><Pencil size={14} aria-hidden="true"/></button>}>
    {fechar => <div className="pv-temp">
      <p className="muted" role="status">Atuais: <strong>{atual}</strong> de {maximo}.</p>
      <div className="pv-temp-linha">
        <input aria-label="Novo valor de PV atuais" inputMode="numeric" value={v} onChange={e => setV(e.target.value)} placeholder={String(atual)} onKeyDown={e => { if (e.key === "Enter" && valido) { e.preventDefault(); onDefinir(n); setV(""); fechar(); } }}/>
        <button type="button" className="btn-primary" disabled={!valido} onClick={() => { onDefinir(n); setV(""); fechar(); }}>Definir</button>
      </div>
    </div>}
  </Flutuante>;
}
