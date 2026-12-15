// Anotações rápidas (computador): botão fixo na borda esquerda que abre as Anotações numa gaveta, sem sair da tela.
// É a mesma página de Anotações (mesmos registros e salvamento automático); fica montada depois da primeira abertura,
// então o que estava sendo escrito continua ali ao fechar e reabrir.
import { NotebookPen, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AnotacoesPanel } from "./Anotacoes";
import { OrigemAbaContext } from "./abrirEmAba";
import type { TabSpec } from "./workspace";
import "./anotacoesRapidas.css";

export function AnotacoesRapidas({ onOpenContent }: { onOpenContent: (s: TabSpec) => void }) {
  const [aberta, setAberta] = useState(false), [montada, setMontada] = useState(false);
  const botao = useRef<HTMLButtonElement>(null), gaveta = useRef<HTMLElement>(null);
  const alternar = () => setAberta(a => { if (!a) setMontada(true); return !a; });
  useEffect(() => {
    if (!aberta) return;
    gaveta.current?.focus({ preventScroll: true });
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape" && gaveta.current?.contains(document.activeElement)) { e.stopPropagation(); setAberta(false); botao.current?.focus(); } };
    document.addEventListener("keydown", tecla, true); return () => document.removeEventListener("keydown", tecla, true);
  }, [aberta]);
  return <>
    <button ref={botao} type="button" className={aberta ? "anotacoes-rapidas-botao aberta" : "anotacoes-rapidas-botao"} aria-expanded={aberta} aria-controls="anotacoes-rapidas"
      title="Anotações rápidas" onClick={alternar}><NotebookPen size={17} aria-hidden="true"/><span>Anotações rápidas</span></button>
    {montada && <aside id="anotacoes-rapidas" ref={gaveta} className={aberta ? "anotacoes-rapidas aberta" : "anotacoes-rapidas"} aria-label="Anotações rápidas" tabIndex={-1} hidden={!aberta}>
      <div className="anotacoes-rapidas-topo"><strong>Anotações rápidas</strong>
        <button type="button" className="carta-icone" aria-label="Fechar anotações rápidas" title="Fechar" onClick={() => { setAberta(false); botao.current?.focus(); }}><X size={16}/></button></div>
      <div className="anotacoes-rapidas-corpo"><OrigemAbaContext.Provider value="anotacoes-rapidas"><AnotacoesPanel onOpenContent={s => { setAberta(false); onOpenContent(s); }}/></OrigemAbaContext.Provider></div>
    </aside>}
  </>;
}
