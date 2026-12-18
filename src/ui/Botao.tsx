/** Botão padrão do app. Use este componente em tela nova: ele já traz o `type="button"` (não envia formulário sem querer)
 *  e as quatro variantes oficiais, as mesmas classes que as telas antigas usam (`btn-primary`, `btn-secondary`, `btn-link`). */
import { forwardRef, type ButtonHTMLAttributes } from "react";

export type VarianteDeBotao = "primario" | "secundario" | "link" | "perigo";
const CLASSE: Record<VarianteDeBotao, string> = { primario: "btn-primary", secundario: "btn-secondary", link: "btn-link", perigo: "btn-secondary danger" };

export const Botao = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variante?: VarianteDeBotao }>(
  function Botao({ variante = "secundario", type = "button", className, ...resto }, ref) {
    return <button ref={ref} type={type} className={[CLASSE[variante], className].filter(Boolean).join(" ")} {...resto}/>;
  });
