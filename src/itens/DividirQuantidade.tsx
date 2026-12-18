import { useState } from "react";
import { Botao } from "../ui/Botao";
import { Modal } from "../ui/Modal";
import { Passo } from "./Movimentacao";

/** Divide a quantidade de uma linha em partes de uma vez: entre os personagens marcados ou em N partes para escolher depois. A soma nunca muda. */
export function DividirQuantidade({ nome, quantidade, alvos, onConfirmar, onFechar }: { nome: string; quantidade: number; alvos: { id: string; nome: string }[]; onConfirmar: (destinos: string[]) => void; onFechar: () => void }) {
  const [marcados, setMarcados] = useState<string[]>([]), [n, setN] = useState(Math.min(2, quantidade));
  const escolhidos = alvos.filter(a => marcados.includes(a.id)).map(a => a.id), cheio = escolhidos.length >= quantidade;
  const partes = escolhidos.length >= 2 ? escolhidos.length : escolhidos.length === 1 ? 0 : n;
  const base = Math.floor(quantidade / Math.max(partes, 1)), sobra = quantidade % Math.max(partes, 1);
  const alternar = (id: string) => setMarcados(m => (m.includes(id) ? m.filter(x => x !== id) : [...m, id]));
  return <Modal titulo="Dividir entre destinatários" largura={460} onFechar={onFechar} acoes={<>
    <Botao onClick={onFechar}>Cancelar</Botao>
    <Botao variante="primario" disabled={partes < 2} onClick={() => onConfirmar(escolhidos.length ? escolhidos : Array(n).fill(""))}>Dividir</Botao></>}>
    <p className="dividir-resumo"><strong>{quantidade} × {nome}</strong></p>
    {!!alvos.length && <section className="dividir-bloco" aria-label="Quem recebe">
      <div className="dividir-topo"><span>Quem recebe</span><Botao variante="link" onClick={() => setMarcados(marcados.length === alvos.length ? [] : alvos.map(a => a.id))}>{marcados.length === alvos.length ? "Limpar" : "Marcar todos"}</Botao></div>
      <div className="dividir-lista">{alvos.map(a => <label key={a.id} className={"dividir-opcao" + (cheio && !marcados.includes(a.id) ? " desativada" : "")}><input type="checkbox" checked={marcados.includes(a.id)} disabled={cheio && !marcados.includes(a.id)} onChange={() => alternar(a.id)}/><span>{a.nome}</span></label>)}</div></section>}
    <div className="dividir-partes" aria-hidden={escolhidos.length > 0} style={escolhidos.length ? { visibility: "hidden" } : undefined}><span>{alvos.length ? "Ou só o número de partes" : "Número de partes"}</span><Passo valor={n} min={2} max={quantidade} rotulo="Número de partes" onChange={setN}/></div>
    <p className="mov-ajuda dividir-aviso" role="status">{partes < 2 ? "Marque pelo menos dois personagens." : cheio ? `Máximo de ${quantidade}: uma unidade para cada. ` + (sobra ? "" : `${partes} partes de ${base}.`) : sobra ? `${partes} partes: ${sobra} ${sobra === 1 ? "fica" : "ficam"} com ${base + 1}, as outras com ${base}.` : `${partes} partes de ${base}.`}</p>
  </Modal>;
}
