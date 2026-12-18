import { useState } from "react";
import { Modal } from "../ui/Modal";
import { Passo } from "./Movimentacao";

/** Divide a quantidade de uma linha em partes de uma vez: entre os personagens marcados ou em N partes para escolher depois. A soma nunca muda. */
export function DividirQuantidade({ nome, quantidade, alvos, onConfirmar, onFechar }: { nome: string; quantidade: number; alvos: { id: string; nome: string }[]; onConfirmar: (destinos: string[]) => void; onFechar: () => void }) {
  const [marcados, setMarcados] = useState<string[]>([]), [n, setN] = useState(Math.min(2, quantidade));
  const escolhidos = alvos.filter(a => marcados.includes(a.id)).slice(0, quantidade).map(a => a.id);
  const partes = escolhidos.length >= 2 ? escolhidos.length : escolhidos.length === 1 ? 0 : n;
  const base = Math.floor(quantidade / Math.max(partes, 1)), sobra = quantidade % Math.max(partes, 1);
  const alternar = (id: string) => setMarcados(m => (m.includes(id) ? m.filter(x => x !== id) : [...m, id]));
  return <Modal titulo="Dividir entre destinatários" largura={420} onFechar={onFechar} acoes={<>
    <button type="button" className="btn-secondary" onClick={onFechar}>Cancelar</button>
    <button type="button" className="btn-primary" disabled={partes < 2} onClick={() => onConfirmar(escolhidos.length ? escolhidos : Array(n).fill(""))}>Dividir</button></>}>
    <p className="mov-ajuda">{quantidade} × {nome}. Marque quem recebe, ou escolha só o número de partes.</p>
    {!!alvos.length && <div className="dist-parte-lista" role="group" aria-label="Quem recebe">
      <button type="button" className="btn-link" onClick={() => setMarcados(marcados.length === alvos.length ? [] : alvos.map(a => a.id))}>{marcados.length === alvos.length ? "Limpar" : "Marcar todos"}</button>
      {alvos.map(a => <label key={a.id} className="mov-pagar"><input type="checkbox" checked={marcados.includes(a.id)} onChange={() => alternar(a.id)}/> {a.nome}</label>)}</div>}
    {!escolhidos.length && <label className="mov-ajuda">Número de partes <Passo valor={n} min={2} max={quantidade} rotulo="Número de partes" onChange={setN}/></label>}
    <p className="mov-ajuda" role="status">{partes < 2 ? "Marque pelo menos dois, ou nenhum para escolher só o número de partes." : sobra ? `${partes} partes: ${sobra} ${sobra === 1 ? "fica" : "ficam"} com ${base + 1}, as outras com ${base}.` : `${partes} partes de ${base}.`}</p>
  </Modal>;
}
