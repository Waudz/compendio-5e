// A única barra de vida do app (ficha, listagens, cartões e Iniciativa): PV atuais/máximos acima, 8 px, verde > 50%, amarelo de 25% a
// 50%, vermelho abaixo de 25%. PV temporários são texto ao lado e nunca mudam o tamanho da barra. Quem chama decide quem pode ver PV.
import type { ReactNode } from "react";
import "./combate.css";

export const faixaDeVida = (atual: number, maximo: number) => { const p = maximo > 0 ? atual / maximo : 0; return p > 0.5 ? "alta" : p >= 0.25 ? "media" : "baixa"; };

export function BarraDeVida({ atual, maximo, temporarios = 0, morto = false, texto, rotulo = "Pontos de vida" }: {
  atual: number; maximo: number; temporarios?: number; /** Morte (ex.: exaustão 6): barra vazia e sem aparência saudável. */ morto?: boolean;
  /** Substitui o "PV a/b" acima da barra. */ texto?: ReactNode; rotulo?: string;
}) {
  const valor = morto ? 0 : Math.max(0, Math.min(maximo, atual));
  return <span className="barra-vida" data-faixa={morto ? "morto" : faixaDeVida(valor, maximo)}>
    <span className="barra-vida-texto">{texto ?? <span>PV {atual}/{maximo}</span>}{morto && <span className="barra-vida-morto"> · morto</span>}{temporarios > 0 && <span className="barra-vida-temp"> +{temporarios}</span>}</span>
    {maximo > 0 && <progress aria-label={rotulo} max={maximo} value={valor}/>}
  </span>;
}
