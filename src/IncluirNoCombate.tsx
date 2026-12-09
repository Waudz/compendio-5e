// Confirmação antes de uma criatura do Bestiário entrar no combate: quantidade e iniciativa rolada ou informada.
import { useState } from "react";
import { Modal } from "./ui/Modal";

export function IncluirNoCombate({ nome, bonus, onIncluir, onFechar }: { nome: string; bonus: number; onIncluir: (quantidade: number, iniciativa: number | null) => void; onFechar: () => void }) {
  const [quantidade, setQuantidade] = useState("1"), [modo, setModo] = useState<"rolar" | "definir">("rolar"), [valor, setValor] = useState("");
  const q = Math.trunc(Number(quantidade)), v = Number(valor);
  const valido = q >= 1 && q <= 20 && (modo === "rolar" || (valor.trim() !== "" && Number.isFinite(v)));
  const incluir = () => { if (valido) onIncluir(q, modo === "rolar" ? null : v); };
  return <Modal titulo={`Adicionar ${nome}`} onFechar={onFechar} acoes={<>
    <button type="button" className="btn-secondary" onClick={onFechar}>Cancelar</button>
    <button type="button" className="btn-primary" disabled={!valido} onClick={incluir}>Adicionar ao combate</button></>}>
    <form className="ini-incluir" onSubmit={e => { e.preventDefault(); incluir(); }}>
      <label>Quantidade<input inputMode="numeric" value={quantidade} onChange={e => setQuantidade(e.target.value)}/></label>
      <fieldset><legend>Iniciativa</legend>
        <label><input type="radio" name="iniciativa" checked={modo === "rolar"} onChange={() => setModo("rolar")}/> Rolar d20 {bonus >= 0 ? "+" : "−"} {Math.abs(bonus)} para cada</label>
        <label><input type="radio" name="iniciativa" checked={modo === "definir"} onChange={() => setModo("definir")}/> Definir o valor</label>
        {modo === "definir" && <label>Valor<input inputMode="decimal" value={valor} onChange={e => setValor(e.target.value)}/></label>}
      </fieldset>
    </form>
  </Modal>;
}
