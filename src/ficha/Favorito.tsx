/** A estrela de favorito: a mesma chave em Habilidades, Magias e nos favoritos. */
import { Star } from "lucide-react";
import { comEstado } from "./estadoJogo";
import type { PropsAba } from "./tipos";

export function Favorito({ draft, estado, onChange, chave, nome }: Pick<PropsAba, "draft" | "estado" | "onChange"> & { chave: string; nome: string }) {
  const marcado = estado.favoritos.includes(chave);
  return <button type="button" className={"ficha-favorito" + (marcado ? " marcado" : "")} aria-pressed={marcado} aria-label={`Favoritar ${nome}`} title={marcado ? "Retirar dos favoritos" : "Marcar como favorito"}
    onClick={() => onChange(comEstado(draft, { favoritos: marcado ? estado.favoritos.filter(x => x !== chave) : [...estado.favoritos, chave] }))}><Star size={15} aria-hidden="true" fill={marcado ? "currentColor" : "none"}/></button>;
}
