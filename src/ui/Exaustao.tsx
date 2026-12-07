// Exaustão por níveis (D&D 2014): um botão compacto com o nível; o popover ajusta e destaca os efeitos acumulados.
import { Minus, Plus } from "lucide-react";
import { EFEITOS_DE_EXAUSTAO } from "../ficha/estadoJogo";
import { Flutuante } from "./Flutuante";
import "./combate.css";

export function Exaustao({ nivel, onNivel, de }: { nivel: number; onNivel?: (n: number) => void; de?: string }) {
  const doNome = de ? ` de ${de}` : "";
  return <Flutuante rotulo={`Exaustão${doNome}`} alinhar="esquerda" gatilho={({ aberto, alternar, ref }) =>
      <button ref={ref} type="button" className={"combate-botao" + (nivel > 0 ? " ativa" : "")} aria-expanded={aberto} aria-label={de ? `Exaustão de ${de}: nível ${nivel}` : `Exaustão ${nivel}: ajustar nível`} onClick={alternar}>Exaustão {nivel}</button>}>
    {() => <div className="exaustao" role="group" aria-label="Níveis de exaustão">
      {onNivel && <div className="pv-temp-linha">
        <button type="button" className="combate-botao" aria-label="Reduzir exaustão" disabled={nivel === 0} onClick={() => onNivel(nivel - 1)}><Minus size={14} aria-hidden="true"/></button>
        <strong role="status">Nível {nivel}</strong>
        <button type="button" className="combate-botao" aria-label="Aumentar exaustão" disabled={nivel === 6} onClick={() => onNivel(nivel + 1)}><Plus size={14} aria-hidden="true"/></button>
      </div>}
      <ol>{EFEITOS_DE_EXAUSTAO.slice(1).map((t, i) => <li key={t} className={i < nivel ? "ativo" : undefined} aria-current={i < nivel ? "true" : undefined}>{t}</li>)}</ol>
      <p className="muted">Os efeitos se acumulam. Um descanso longo remove um nível.</p>
    </div>}
  </Flutuante>;
}
