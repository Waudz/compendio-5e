/** Seção da página principal (Fixados, Demais locais…): título com seta e quantidade, recolhível, separada da seguinte por uma linha discreta. */
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

export function SecaoDePagina({ titulo, quantidade, aberta, aoAlternar, className = "", children }: { titulo: string; quantidade?: number; aberta: boolean; aoAlternar: () => void; className?: string; children: ReactNode }) {
  return <section className={`secao-pagina ${className}`.trim()} aria-label={titulo}>
    <h2 className="secao-pagina-titulo"><button type="button" aria-expanded={aberta} aria-label={`${aberta ? "Recolher" : "Expandir"} ${titulo}`} onClick={aoAlternar}>
      <ChevronRight size={15} aria-hidden="true" className={aberta ? "aberta" : undefined}/><span>{titulo}</span>{quantidade !== undefined && <small>{quantidade}</small>}</button></h2>
    {aberta && children}
  </section>;
}
