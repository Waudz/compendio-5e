// Janela flutuante pequena ancorada ao botão que a abre (PV temporários, condições, resultado de rolagem). Fecha ao clicar fora ou com Escape.
import { useRef, useState, type ReactNode } from "react";
import { useFecharMenu } from "../useFecharMenu";
import "./ui.css";

export function Flutuante({ gatilho, rotulo, children, alinhar = "direita" }: {
  /** Recebe o estado e devolve o botão (com `ref` e `onClick` fornecidos). */
  gatilho: (p: { aberto: boolean; alternar: () => void; ref: React.RefObject<HTMLButtonElement> }) => ReactNode;
  rotulo: string; children: (fechar: () => void) => ReactNode; alinhar?: "direita" | "esquerda";
}) {
  const [aberto, setAberto] = useState(false), caixa = useRef<HTMLDivElement>(null), botao = useRef<HTMLButtonElement>(null) as React.RefObject<HTMLButtonElement>;
  useFecharMenu(aberto, caixa, botao, () => setAberto(false));
  return <span className="flutuante">{gatilho({ aberto, alternar: () => setAberto(a => !a), ref: botao })}
    {aberto && <div ref={caixa} className={`flutuante-janela ${alinhar}`} role="dialog" aria-label={rotulo}>{children(() => setAberto(false))}</div>}</span>;
}
