import { useEffect, useRef } from "react";
import { RetratoQuadrado } from "./RetratoCombate";
import { imagemDoMonstro } from "./ficha/imagensCatalogo";
import type { EstadoCombate } from "./combate";

/** A trilha inteira se move; os cartões mantêm a identidade entre turnos. */
export function FaixaTurnos({ ordem, turno, retratos }: { ordem: EstadoCombate["combatentes"]; turno: EstadoCombate["turno"]; retratos: ReadonlyMap<string, string> }) {
  const atual = ordem.findIndex(c => c.id === turno), faixa = useRef<HTMLDivElement>(null);
  // sem espaço de sobra a sequência fica centralizada; com excesso rola na horizontal e o turno atual vem para o centro
  useEffect(() => {
    const caixa = faixa.current;
    if (!caixa) return;
    const centrar = (behavior: ScrollBehavior) => {
      const el = caixa.querySelector<HTMLElement>(".faixa-personagem.ativo");
      if (el && caixa.scrollWidth > caixa.clientWidth) caixa.scrollTo?.({ left: el.offsetLeft - (caixa.clientWidth - el.offsetWidth) / 2, behavior });
    };
    centrar("smooth");
    // a largura muda sem mudar o turno (dividir o painel, girar o aparelho): recentralizar também nesses casos
    if (typeof ResizeObserver === "undefined") return;
    let largura = caixa.clientWidth;
    const observador = new ResizeObserver(() => { if (caixa.clientWidth !== largura) { largura = caixa.clientWidth; centrar("auto"); } });
    observador.observe(caixa);
    return () => observador.disconnect();
  }, [atual, ordem.length]);
  if (atual < 0) return null;
  return <div ref={faixa} className="faixa-turnos" aria-label="Sequência visual de turnos"><div className="faixa-trilha">{ordem.map((c, i) => <div key={c.id} className={`faixa-personagem${i === atual ? " ativo" : i < atual ? " passado" : ""}${c.pvMax && c.pv === 0 ? " derrotado" : ""}`} aria-current={i === atual ? "step" : undefined} title={c.nome}><RetratoQuadrado tipo={c.ref?.tipo ?? "avulso"} src={c.ref?.tipo === "personagem" ? retratos.get(c.ref.id) : c.ref?.tipo === "monstro" ? imagemDoMonstro(c.ref.id) : undefined} tamanho={60}/><small>{c.nome}</small><span>{c.iniciativa}</span></div>)}</div></div>;
}
