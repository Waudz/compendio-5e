import { useState } from "react";

/** Notas privadas do mestre (criaturas, recipientes…): lidas e, quando há como gravar, editadas no próprio campo; salvam ao sair dele. */
export function NotasDoMestre({ texto, onSalvar }: { texto: string; onSalvar?: (t: string) => void }) {
  const [valor, setValor] = useState(texto);
  if (!onSalvar) return <p>{texto || "Sem notas."}</p>;
  return <><label>Notas do mestre<textarea rows={5} maxLength={2000} value={valor} placeholder="Táticas, segredos, lembretes…" onChange={e => setValor(e.target.value)} onBlur={() => { if (valor.trim() !== texto.trim()) onSalvar(valor.trim()); }}/></label>
    <small className="muted">Só o mestre vê estas notas. Salvam ao sair do campo.</small></>;
}
