import { useState } from "react";

/** Notas privadas do mestre (criaturas, recipientes…): lidas e, quando há como gravar, editadas no próprio campo; salvam ao sair dele. */
export function NotasDoMestre({ texto, onSalvar, semRotulo = false }: { texto: string; onSalvar?: (t: string) => void; /** A seção em volta já traz o título. */ semRotulo?: boolean }) {
  const [valor, setValor] = useState(texto);
  if (!onSalvar) return <p>{texto || "Sem notas."}</p>;
  return <><label className="notas-mestre">{semRotulo ? <span className="sr-only">Notas do mestre</span> : "Notas do mestre"}<textarea rows={semRotulo ? 3 : 5} maxLength={2000} value={valor} placeholder="Observações, segredos, lembretes…" onChange={e => setValor(e.target.value)} onBlur={() => { if (valor.trim() !== texto.trim()) onSalvar(valor.trim()); }}/></label>
    <small className="muted">Visível somente para o mestre. Salvamento automático.</small></>;
}
