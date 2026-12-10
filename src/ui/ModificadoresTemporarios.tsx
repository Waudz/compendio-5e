// Bônus e penalidades temporários: o mesmo bloco na ficha do personagem e na ficha da criatura em jogo.
import { ChevronDown, Plus, SlidersHorizontal, X } from "lucide-react";
import { useState } from "react";
import { ROTULO_ALVO, type AlvoMod, type ModTemporario } from "../ficha/estadoJogo";
import { novoId, sinal } from "../ficha/tipos";

export function ModificadoresTemporarios({ lista, onMudar }: { lista: readonly ModTemporario[]; onMudar: (lista: ModTemporario[]) => void }) {
  const [aberto, setAberto] = useState(false), [nome, setNome] = useState(""), [alvo, setAlvo] = useState<AlvoMod>("ac"), [valor, setValor] = useState("1");
  const n = Number(valor), valido = Number.isInteger(n) && n !== 0 && Math.abs(n) <= 30;
  const total = lista.length;
  return <section className="ficha-bloco" aria-label="Modificadores temporários">
    <details className="ficha-recolhivel" open={total > 0 || undefined}>
      <summary><SlidersHorizontal size={14} aria-hidden="true"/> <span>Modificadores temporários{total > 0 ? ` (${total})` : ""}</span> <ChevronDown size={14} aria-hidden="true"/></summary>
      {total > 0 && <ul className="ficha-chips">{lista.map(m => <li key={m.id} className="ficha-chip"><span>{m.nome || "Efeito"} · {ROTULO_ALVO[m.alvo]} {sinal(m.valor)}</span>
        <button type="button" aria-label={`Remover modificador ${m.nome || ROTULO_ALVO[m.alvo]}`} onClick={() => onMudar(lista.filter(x => x.id !== m.id))}><X size={12} aria-hidden="true"/></button></li>)}</ul>}
      {!aberto && <button type="button" className="ficha-acao-discreta" aria-label="Adicionar efeito temporário" disabled={total >= 20} onClick={() => setAberto(true)}><Plus size={13} aria-hidden="true"/> Adicionar efeito</button>}
      {aberto && <form className="ficha-campos" onSubmit={e => { e.preventDefault(); if (!valido) return; onMudar([...lista, { id: novoId(), nome: nome.trim(), alvo, valor: n }]); setNome(""); setAberto(false); }}>
        <label>Afeta<select aria-label="Alvo do modificador" value={alvo} onChange={e => setAlvo(e.target.value as AlvoMod)}>{Object.entries(ROTULO_ALVO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Valor<input aria-label="Valor do modificador" type="number" min={-30} max={30} value={valor} onChange={e => setValor(e.target.value)}/></label>
        <label className="ficha-campo-largo">Nome (opcional)<input aria-label="Nome do efeito temporário" placeholder="Ex.: Escudo da Fé" maxLength={60} value={nome} onChange={e => setNome(e.target.value)}/></label>
        <div className="ficha-campo-largo row"><button type="submit" className="btn-primary" disabled={!valido}>Aplicar</button><button type="button" className="btn-secondary" onClick={() => setAberto(false)}>Cancelar</button></div>
      </form>}
    </details>
  </section>;
}
