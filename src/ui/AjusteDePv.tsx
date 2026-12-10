// Dano, cura e PV temporários: o mesmo controle na ficha do personagem e na ficha da criatura em jogo.
import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { avisosDeDano } from "../vitais/regrasDeDano";
import { avisarAtencao } from "./aviso";
import { PvTemporarios } from "./PvTemporarios";

export type AcaoDePv = { tipo: "dano" | "temporarios"; valor: number } | { tipo: "cura"; valor: number; maximo: number };
/** Campo vazio vale 1 ao executar uma ação. */
export function AjusteDePv({ pv, temp, maximo, concentracao = "", onAcao }: { pv: number; temp: number; maximo: number; concentracao?: string; onAcao: (a: AcaoDePv) => void }) {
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
  </form>;
}
