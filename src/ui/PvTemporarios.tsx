// PV temporários (D&D 2014): não se acumulam (o novo valor substitui o anterior) e absorvem o dano antes dos PV.
import { Droplets, Minus, Plus } from "lucide-react";
import { useState } from "react";
import { Flutuante } from "./Flutuante";
import "./combate.css";

export function PvTemporarios({ atual, onDefinir, de }: { atual: number; onDefinir: (valor: number) => void; de?: string }) {
  const [v, setV] = useState("");
  const n = Number(v), valido = v.trim() !== "" && Number.isInteger(n) && n >= 0 && n <= 999;
  const doNome = de ? ` de ${de}` : "";
  const definir = (x: number) => onDefinir(Math.max(0, Math.min(999, x)));
  return <Flutuante rotulo={`PV temporários${doNome}`} gatilho={({ aberto, alternar, ref }) =>
      <button ref={ref} type="button" className="combate-botao" aria-label={de ? `Definir PV temporários de ${de}` : `PV temp. ${atual}: definir PV temporários`} aria-expanded={aberto} onClick={alternar}><Droplets size={14} aria-hidden="true"/> PV temp.{atual ? ` ${atual}` : ""}</button>}>
    {fechar => <form className="pv-temp" onSubmit={e => { e.preventDefault(); if (valido) { definir(n); setV(""); fechar(); } }}>
      <p className="muted" role="status">Atuais: <strong>{atual}</strong>. Não se acumulam: o novo valor substitui o anterior.</p>
      <div className="pv-temp-linha">
        <button type="button" className="combate-botao" aria-label={`Diminuir PV temporários${doNome}`} disabled={atual === 0} onClick={() => definir(atual - 1)}><Minus size={14} aria-hidden="true"/></button>
        <input aria-label={`Novo valor de PV temporários${doNome}`} inputMode="numeric" value={v} onChange={e => setV(e.target.value)} placeholder={String(atual)}/>
        <button type="button" className="combate-botao" aria-label={`Aumentar PV temporários${doNome}`} onClick={() => definir(atual + 1)}><Plus size={14} aria-hidden="true"/></button>
        <button type="submit" className="btn-primary" disabled={!valido}>Definir</button>
      </div>
      <button type="button" className="combate-botao" disabled={!atual} onClick={() => { definir(0); setV(""); fechar(); }}>Remover PV temporários</button>
    </form>}
  </Flutuante>;
}
