/** Seção com cabeçalho inteiramente clicável; botões do cabeçalho (ex.: Adicionar) ficam fora da área de expandir. */
import { ChevronDown } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import "./ui.css";

export function SecaoRecolhivel({ titulo, resumo, acoes, inicial = false, abrir = false, rotulo = titulo, children }: { titulo: string; resumo?: ReactNode; acoes?: ReactNode; inicial?: boolean; /** Abre a seção (ex.: ao adicionar pelo cabeçalho). */ abrir?: boolean; rotulo?: string; children: ReactNode }) {
  const [aberta, setAberta] = useState(inicial);
  useEffect(() => { if (abrir) setAberta(true); }, [abrir]);
  return <section className="secao-rec" aria-label={rotulo}>
    <div className="secao-rec-topo">
      <h3><button type="button" aria-expanded={aberta} onClick={() => setAberta(a => !a)}><span>{titulo}</span>{resumo && <small>{resumo}</small>}<ChevronDown size={16} aria-hidden="true" className={aberta ? "virado" : ""}/></button></h3>
      {acoes}
    </div>
    <div className="secao-rec-corpo" hidden={!aberta}>{children}</div>
  </section>;
}
