// Estado compacto num cartão de Personagens: PV, temporários, condições e estado vital, lidos da MESMA fonte da ficha.
// Uma linha só (o cartão não muda de altura). 0 PV aparece como "caído"; morte é o estado vital.
import { lerEstadoJogo, pvMaximoComExaustao } from "../ficha/estadoJogo";
import { BarraDeVida } from "../ui/BarraDeVida";
import type { LinhaVital } from "../vitais/loja";
import { RotuloVital } from "./ControleVital";
import type { EstadoVitalidade } from "./estado";

export function EstadoNoCartao({ vital, maximo, vitalidade }: { vital?: LinhaVital; maximo?: number; vitalidade: EstadoVitalidade }) {
  const exaustao = vital ? lerEstadoJogo(vital.draft).exaustao : 0;
  const pvMax = maximo ? pvMaximoComExaustao(maximo, exaustao) : 0;
  const texto = [vital && vital.pv === 0 && vitalidade !== "morto" ? "caído" : null, exaustao ? `Exaustão ${exaustao}` : null, ...(vital?.condicoes ?? [])].filter(Boolean).join(" · ");
  return <span className="cd-estado" title={texto || undefined}>{vital && pvMax > 0 && <BarraDeVida atual={Math.min(pvMax, vital.pv)} maximo={pvMax} temporarios={vital.temp} morto={exaustao >= 6 || vitalidade === "morto"}/>}
    <span className="cd-estado-texto">{vitalidade === "desconhecido" && <RotuloVital estado={vitalidade}/>}{vitalidade === "desconhecido" && texto ? " · " : ""}{texto || (vitalidade === "desconhecido" ? "" : " ")}</span></span>;
}
