// Estado compacto num cartão de Personagens: PV, temporários, condições e estado vital, lidos da MESMA fonte da ficha.
// Uma linha só (o cartão não muda de altura). 0 PV aparece como "caído"; morte é o estado vital.
import { lerEstadoJogo, pvMaximoComExaustao } from "../ficha/estadoJogo";
import { Heart } from "lucide-react";
import { faixaDeVida } from "../ui/BarraDeVida";
import type { LinhaVital } from "../vitais/loja";
import { RotuloVital } from "./ControleVital";
import type { EstadoVitalidade } from "./estado";

export function EstadoNoCartao({ vital, maximo, vitalidade }: { vital?: LinhaVital; maximo?: number; vitalidade: EstadoVitalidade }) {
  const exaustao = vital ? lerEstadoJogo(vital.draft).exaustao : 0;
  const pvMax = maximo ? pvMaximoComExaustao(maximo, exaustao) : 0;
  const texto = [vital && vital.pv === 0 && vitalidade !== "morto" ? "caído" : null, exaustao ? `Exaustão ${exaustao}` : null, ...(vital?.condicoes ?? [])].filter(Boolean).join(" · ");
  const morto = exaustao >= 6 || vitalidade === "morto", atual = vital ? Math.min(pvMax, vital.pv) : 0;
  const faixa = morto ? "morto" : faixaDeVida(atual, pvMax);
  const rotulo = vital && pvMax > 0 ? `${morto ? 0 : atual} de ${pvMax} PV${vital.temp ? `, mais ${vital.temp} temporários` : ""}${texto ? `. ${texto}` : ""}` : texto || undefined;
  // PV como número com coração: sem barra no cartão (a barra fica na ficha e na Iniciativa)
  return <span className="cd-estado" data-faixa={faixa} title={rotulo} role={rotulo ? "img" : undefined} aria-label={rotulo}>{vital && pvMax > 0 && <span className="cd-estado-pv"><Heart size={13} aria-hidden="true"/>{morto ? 0 : atual}/{pvMax}{vital.temp > 0 && <small> +{vital.temp}</small>}</span>}
    {vitalidade === "desconhecido" && <span className="cd-estado-texto"><RotuloVital estado={vitalidade}/></span>}</span>;
}
