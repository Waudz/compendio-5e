// O controle único de visibilidade da identidade: olho (público), cadeado (privado) e usuários (público diferente do verdadeiro).
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Eye, Lock, Users } from "lucide-react";
import type { CampoPublico } from "../rules/public-identity";
import "./visibilidade.css";

/** Sem `onTrocar` é só a marca (privacidade permanente ou leitura); com ele, alterna direto. */
export function Marca({ publico, campo, onTrocar, desativada }: { publico: boolean; campo: string; onTrocar?: () => void; desativada?: boolean }) {
  const estado = publico ? "visível aos outros jogadores" : "privado", Icone = publico ? Eye : Lock;
  if (!onTrocar) return <span className="marca-visivel" role="img" aria-label={`${campo}: ${estado}`} title={estado}><Icone size={13} aria-hidden="true"/></span>;
  return <button type="button" className="marca-visivel" aria-pressed={publico} aria-label={`Mostrar ${campo} aos outros jogadores`} title={`${campo}: ${estado}`} disabled={desativada} onClick={onTrocar}><Icone size={13} aria-hidden="true"/></button>;
}

const OPCOES = [["sheet", "Mostrar informação verdadeira"], ["hidden", "Ocultar informação"], ["custom", "Apresentar outra informação"]] as const;

/** Nome e raça: janela flutuante junto ao campo, sem deslocar o formulário. `entrada` desenha o campo da informação apresentada. */
export function VisibilidadeAvancada({ campo, valor, onChange, desativada, entrada }: {
  campo: string; valor: CampoPublico; onChange: (c: CampoPublico) => void; desativada?: boolean;
  entrada: (valor: string, mudar: (v: string) => void) => ReactNode;
}) {
  const [aberta, setAberta] = useState(false), raiz = useRef<HTMLSpanElement>(null), grupo = useId();
  useEffect(() => {
    if (!aberta) return;
    const fora = (e: PointerEvent) => { if (!raiz.current?.contains(e.target as Node)) setAberta(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setAberta(false); } };
    document.addEventListener("pointerdown", fora); document.addEventListener("keydown", esc, true);
    return () => { document.removeEventListener("pointerdown", fora); document.removeEventListener("keydown", esc, true); };
  }, [aberta]);
  const Icone = valor.mode === "sheet" ? Eye : valor.mode === "hidden" ? Lock : Users;
  const estado = valor.mode === "sheet" ? "informação verdadeira e pública" : valor.mode === "hidden" ? "oculto" : "outra informação é apresentada";
  return <span className="visibilidade" ref={raiz}>
    <button type="button" className="marca-visivel" aria-haspopup="dialog" aria-expanded={aberta} aria-label={`Visibilidade de ${campo}`} title={`${campo}: ${estado}`} disabled={desativada} onClick={() => setAberta(a => !a)}><Icone size={13} aria-hidden="true"/></button>
    {aberta && <div className="visibilidade-janela" role="dialog" aria-label={`Visibilidade de ${campo}`}>
      {OPCOES.map(([modo, rotulo]) => <label key={modo}><input type="radio" name={grupo} checked={valor.mode === modo} onChange={() => onChange({ mode: modo, value: valor.value })}/> {rotulo}</label>)}
      {valor.mode === "custom" && entrada(valor.value ?? "", v => onChange({ mode: "custom", value: v }))}
    </div>}
  </span>;
}
