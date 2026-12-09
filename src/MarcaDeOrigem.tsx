import { useContext } from "react";
import { OrigensContext } from "./tesouroDoEncontro";

/** Só aparece no modo "Distribuir tesouro", direto no cartão da origem. Nada vem marcado; origens indisponíveis ficam visíveis com a razão. */
export function MarcaDeOrigem({ chave, nome }: { chave: string; nome: string }) {
  const { selecionando, marcadas, alternar, indisponiveis } = useContext(OrigensContext);
  if (!selecionando) return null;
  const motivo = indisponiveis.get(chave);
  return <label className={"enc-marca-origem" + (motivo ? " indisponivel" : "")} title={motivo}>
    <input type="checkbox" checked={!motivo && marcadas.has(chave)} disabled={!!motivo} onChange={() => alternar(chave)} aria-label={`Distribuir o tesouro de ${nome}`}/> {motivo ?? "Selecionar"}</label>;
}
