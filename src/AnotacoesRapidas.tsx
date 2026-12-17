// Anotações rápidas (computador): botão na barra superior (ao lado do sino) que abre as Anotações numa gaveta, sem sair da tela.
// É a mesma página de Anotações (mesmos registros e salvamento automático); fica montada depois da primeira abertura,
// então o que estava sendo escrito continua ali ao fechar e reabrir.
import { NotebookPen, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnotacoesPanel } from "./Anotacoes";
import { AbrirEmAbaContext, OrigemAbaContext, type AbrirEmAba } from "./abrirEmAba";
import type { TabSpec } from "./workspace";
import "./anotacoesRapidas.css";

const EVENTO = "compendio:anotacoes-rapidas";
/** Botão da barra superior; a gaveta (abaixo) escuta o evento, então os dois não precisam morar no mesmo lugar. */
export function BotaoAnotacoesRapidas() {
  return <button type="button" id="anotacoes-rapidas-botao" className="anotacoes-rapidas-botao" title="Anotações rápidas" aria-label="Anotações rápidas"
    onClick={() => window.dispatchEvent(new Event(EVENTO))}><NotebookPen size={18} aria-hidden="true"/></button>;
}

export function AnotacoesRapidas({ onOpenContent, painel }: { onOpenContent: (s: TabSpec) => void; /** Abre registros no painel lateral (mesmo caminho das Anotações abertas por lá). */ painel?: AbrirEmAba }) {
  const [aberta, setAberta] = useState(false), [montada, setMontada] = useState(false);
  const gaveta = useRef<HTMLElement>(null);
  const alternar = () => setAberta(a => { if (!a) setMontada(true); return !a; });
  useEffect(() => { window.addEventListener(EVENTO, alternar); return () => window.removeEventListener(EVENTO, alternar); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!aberta) return;
    gaveta.current?.focus({ preventScroll: true });
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape" && gaveta.current?.contains(document.activeElement)) { e.stopPropagation(); setAberta(false); document.getElementById("anotacoes-rapidas-botao")?.focus(); } };
    document.addEventListener("keydown", tecla, true); return () => document.removeEventListener("keydown", tecla, true);
  }, [aberta]);
  // clicar num nome citado abre o registro no painel lateral e recolhe a gaveta, para ele aparecer
  const aoPainel = useMemo<AbrirEmAba | null>(() => painel ? {
    aoLado: s => { setAberta(false); painel.aoLado?.(s); }, navegar: s => { setAberta(false); (painel.navegar ?? painel.abrir)(s); },
    abrir: s => { setAberta(false); painel.abrir(s); }, mostrar: painel.mostrar } : null, [painel]);
  return <>
    {montada && <aside id="anotacoes-rapidas" ref={gaveta} className={aberta ? "anotacoes-rapidas aberta" : "anotacoes-rapidas"} aria-label="Anotações rápidas" tabIndex={-1} hidden={!aberta}>
      <div className="anotacoes-rapidas-topo"><strong>Anotações rápidas</strong>
        <button type="button" className="carta-icone" aria-label="Fechar anotações rápidas" title="Fechar" onClick={() => { setAberta(false); document.getElementById("anotacoes-rapidas-botao")?.focus(); }}><X size={16}/></button></div>
      <div className="anotacoes-rapidas-corpo"><AbrirEmAbaContext.Provider value={aoPainel}><OrigemAbaContext.Provider value="anotacoes-rapidas"><AnotacoesPanel onOpenContent={s => { setAberta(false); onOpenContent(s); }}/></OrigemAbaContext.Provider></AbrirEmAbaContext.Provider></div>
    </aside>}
  </>;
}
