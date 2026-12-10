// Seleção de encontro preparado para a Iniciativa: uma linha por criatura. Nada é gravado aqui: devolve o encontro com a seleção.
import "./ui/ui.css";
import "./adicionar-combatentes.css";
import { Swords } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { instanciasParaEnviar, type Encontro } from "./combate";
import { RetratoDeCriatura, RetratoQuadrado } from "./RetratoCombate";

const disponivel = (enc: Encontro, id: string, quantidade: number) => Math.max(0, quantidade - (enc.atual?.criaturas.filter(c => c.participanteId === id && (c.noCombate || c.situacao === "derrotada")).length ?? 0));

type Marca = Record<string, { incluir: boolean; qtd: string }>;

/** Monta o encontro a enviar: só as criaturas marcadas, com as quantidades escolhidas (1 a 50). Pura, testável. */
export function selecionarParticipantes(enc: Encontro, marcas: Marca): Encontro {
  const participantes = enc.participantes.flatMap(p => {
    const m = marcas[p.id]; if (m && !m.incluir) return [];
    const n = m ? Number(m.qtd) : p.quantidade;
    return Number.isInteger(n) && n >= 1 && n <= disponivel(enc, p.id, p.quantidade) ? [{ ...p, quantidade: n }] : [];
  });
  return { ...enc, participantes };
}

export type LinhaDeInstancia = { id: string; nome: string; pv?: number; pvMax?: number; ca?: number; ref?: { tipo: string; id: string }; indisponivel?: string };
/** Todas as criaturas do encontro, uma a uma; as que não podem entrar vêm com o motivo. `emCombate`: `<encontro>:<criatura>` e `<tipo>:<id da ficha>`. */
export function linhasDoEncontro(enc: Encontro, emCombate: ReadonlySet<string> = new Set()): LinhaDeInstancia[] {
  const livres = new Map(instanciasParaEnviar({ ...enc, selecao: undefined }).map(i => [i.criaturaId, i]));
  const linhas = enc.participantes.flatMap(p => {
    const doEstado = (enc.atual?.criaturas ?? []).filter(c => c.participanteId === p.id);
    const ids = [...new Set([...Array.from({ length: p.quantidade }, (_, i) => `${p.id}#${i + 1}`), ...doEstado.map(c => c.id)])];
    return ids.flatMap((id): LinhaDeInstancia[] => {
      const livre = livres.get(id), estado = doEstado.find(c => c.id === id);
      if (!livre && !estado) return [];
      const ref = livre?.ref ?? p.ref;
      const jaEsta = emCombate.has(`${enc.id}:${id}`) || (!!ref && ref.tipo !== "monstro" && emCombate.has(`${ref.tipo}:${ref.id}`));
      const indisponivel = estado?.situacao === "derrotada" ? "Derrotada" : jaEsta || !livre ? "Já está no combate" : undefined;
      const base = livre ?? estado!;
      return [{ id, nome: base.nome, pv: base.pvMax ? base.pv ?? base.pvMax : undefined, pvMax: base.pvMax, ca: base.ca, ref, indisponivel }];
    });
  });
  // nomes iguais ganham número, para cada linha ser uma criatura reconhecível
  const vezes = new Map<string, number>(), vistos = new Map<string, number>();
  linhas.forEach(l => vezes.set(l.nome, (vezes.get(l.nome) ?? 0) + 1));
  return linhas.map(l => { if (vezes.get(l.nome)! < 2) return l; const n = (vistos.get(l.nome) ?? 0) + 1; vistos.set(l.nome, n); return { ...l, nome: `${l.nome} ${n}` }; });
}

function CartaoEncontro({ enc, emCombate, onEnviar, aoCancelar }: { enc: Encontro; emCombate?: ReadonlySet<string>; onEnviar: (e: Encontro) => void; aoCancelar: () => void }) {
  const linhas = linhasDoEncontro(enc, emCombate), livres = linhas.filter(l => !l.indisponivel).map(l => l.id);
  const [fora, setFora] = useState<string[]>([]);
  const escolhidos = livres.filter(id => !fora.includes(id));
  return <li className="ac-encontro">
    <div className="ac-encontro-topo"><strong>{enc.nome}</strong>
      <button type="button" className="multi-selecao-link" disabled={!livres.length} onClick={() => setFora([])}>Selecionar todos</button>
      <button type="button" className="multi-selecao-link" disabled={!livres.length} onClick={() => setFora(livres)}>Desmarcar todos</button></div>
    {!livres.length && <p className="muted">Sem criaturas disponíveis. As que estão em combate ou derrotadas não serão duplicadas.</p>}
    <ul className="ac-lista">{linhas.map(l => <li key={l.id}><label className={l.indisponivel ? "ac-linha indisponivel" : "ac-linha"}>
      <input type="checkbox" className="sel-circulo" disabled={!!l.indisponivel} checked={!l.indisponivel && !fora.includes(l.id)} onChange={e => setFora(antes => e.target.checked ? antes.filter(x => x !== l.id) : [...antes, l.id])}/>
      {l.ref?.tipo === "monstro" ? <RetratoDeCriatura id={l.ref.id} tamanho={36}/> : <RetratoQuadrado tipo={l.ref?.tipo === "personagem" ? "personagem" : l.ref?.tipo === "npc" ? "npc" : "monstro"} tamanho={36}/>}
      <span className="ac-nome"><strong>{l.nome}</strong><small>{[l.pvMax ? `PV ${l.pv}/${l.pvMax}` : null, l.ca ? `CA ${l.ca}` : null, l.indisponivel].filter(Boolean).join(" · ")}</small></span>
    </label></li>)}</ul>
    <div className="ac-encontro-acoes">
      <button type="button" className="btn-secondary" onClick={aoCancelar}>Cancelar</button>
      <button type="button" className="btn-primary" disabled={!escolhidos.length} onClick={() => onEnviar({ ...enc, selecao: escolhidos })} aria-label={`Incluir no combate: ${enc.nome}`}><Swords size={14} aria-hidden="true"/> Incluir {escolhidos.length || ""} no combate</button>
    </div>
  </li>;
}

/** Quem já está no combate é preservado (o chamador só acrescenta). Sem encontros: orientação para criá-los. */
export function SeletorEncontro({ encontros, emCombate, onEnviar, rotulo = "Adicionar encontro preparado", automatico = false, aoFechar }: { encontros: readonly Encontro[] | null; emCombate?: ReadonlySet<string>; onEnviar: (e: Encontro) => void; rotulo?: string; automatico?: boolean; aoFechar?: () => void }) {
  const [aberto, setAberto] = useState(automatico);
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (aberto && !dialogo.current?.open) dialogo.current?.showModal(); }, [aberto]);
  const fechar = () => { dialogo.current?.close(); setAberto(false); };
  return <>{!automatico && <button type="button" className="btn-secondary" onClick={() => setAberto(true)}><Swords size={15} aria-hidden="true"/> {rotulo}</button>}
    <dialog ref={dialogo} className="ini-dialogo ac-dialogo" aria-label={rotulo} onClose={() => { setAberto(false); aoFechar?.(); }} onKeyDown={e => { if (e.key === "Escape") e.stopPropagation(); }}>
      {aberto && <><h3>{rotulo}</h3>
      {encontros === null ? <p className="muted" role="status">Carregando os encontros…</p>
      : encontros.length === 0 ? <p className="muted">Nenhum encontro preparado. Crie um em Encontros.</p>
      : <ul className="ac-encontros">{encontros.map(enc => <CartaoEncontro key={enc.id} enc={enc} emCombate={emCombate} aoCancelar={fechar} onEnviar={e => { onEnviar(e); fechar(); }}/>)}</ul>}
      {!encontros?.length && <button type="button" className="btn-secondary" onClick={fechar}>Cancelar</button>}</>}
    </dialog></>;
}
