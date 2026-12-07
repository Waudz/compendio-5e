/** Botões de acerto e dano de um ataque, usados nas fichas e nas consultas durante o combate. O resultado fica só na tela de quem rolou. */
import { useState } from "react";
import { Dices } from "lucide-react";
import { formulaDaOpcao, rolarAcerto, rolarDano, type AtaqueLido } from "./rolagens";

export function RolagensDeAtaque({ nome, ataque, desvantagem = false, semAcerto = false }: {
  /** Magias sem rolagem de ataque: só o dano. */ semAcerto?: boolean; nome: string; ataque: AtaqueLido; /** Ex.: exaustão nível 3 ou mais. */ desvantagem?: boolean }) {
  const [resultado, setResultado] = useState(""), [critico, setCritico] = useState(false);
  const bonus = ataque.bonus < 0 ? `−${-ataque.bonus}` : `+${ataque.bonus}`;
  return <div className="ataque-rolagens" role="group" aria-label={`Rolagens: ${nome}`}>
    {!semAcerto && <button type="button" className="ataque-botao" aria-label={`Rolar acerto de ${nome} (${bonus})${desvantagem ? ", com desvantagem" : ""}`}
      onClick={() => { const r = rolarAcerto(ataque.bonus, Math.random, desvantagem ? "desvantagem" : "normal"); setCritico(r.dados[0] === 20); setResultado(`Acerto: ${r.texto}`); }}><Dices size={14} aria-hidden="true"/> Acerto {bonus}{desvantagem ? <small> · desvantagem</small> : null}</button>}
    {ataque.dano.map((o, i) => <button key={i} type="button" className="ataque-botao" title={o.condicao}
      aria-label={`Rolar dano de ${nome}: ${formulaDaOpcao(o)}${o.condicao ? `, ${o.condicao}` : ""}`}
      onClick={() => setResultado(`Dano${o.condicao ? ` (${o.condicao})` : ""}: ${rolarDano(o, critico).texto}`)}>
      <Dices size={14} aria-hidden="true"/> Dano {formulaDaOpcao(o)}{o.condicao ? <small> · {o.condicao}</small> : null}</button>)}
    {ataque.dano.length > 0 && <label className="ataque-critico"><input type="checkbox" checked={critico} onChange={e => setCritico(e.target.checked)}/> Crítico</label>}
    <p className="ataque-resultado" role="status">{resultado}</p>
  </div>;
}
