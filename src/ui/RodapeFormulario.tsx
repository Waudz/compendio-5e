// Rodapé único dos formulários de criação e edição: Remover (destrutivo, discreto, à esquerda), Cancelar e Salvar.
import { Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import "./ui.css";

export function RodapeFormulario({ onSalvar, onCancelar, onRemover, ocupado = false, podeSalvar = true, salvar = "Salvar", remover = "Remover", extra }: {
  /** Sem `onSalvar`, o botão envia o formulário em volta. */ onSalvar?: () => void; onCancelar?: () => void; onRemover?: () => void;
  ocupado?: boolean; podeSalvar?: boolean; salvar?: string; remover?: string; extra?: ReactNode;
}) {
  return <div className="rodape-form">
    {onRemover && <button type="button" className="btn-secondary danger rodape-remover" disabled={ocupado} onClick={onRemover}><Trash2 size={15} aria-hidden="true"/> {remover}</button>}
    {extra}
    {onCancelar && <button type="button" className="btn-secondary" disabled={ocupado} onClick={onCancelar}>Cancelar</button>}
    <button type={onSalvar ? "button" : "submit"} className="btn-primary" disabled={ocupado || !podeSalvar} onClick={onSalvar}>{ocupado ? "Salvando…" : salvar}</button>
  </div>;
}
