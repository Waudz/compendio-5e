import { useContext } from "react";
import { OrigensContext } from "./tesouroDoEncontro";

/** Só aparece no modo "Distribuir tesouro". Nada vem marcado: a escolha é sempre do mestre. */
export function MarcaDeOrigem({ chave, nome }: { chave: string; nome: string }) {
  const { selecionando, marcadas, alternar } = useContext(OrigensContext);
  if (!selecionando) return null;
  return <label className="enc-marca-origem"><input type="checkbox" checked={marcadas.has(chave)} onChange={() => alternar(chave)} aria-label={`Distribuir o tesouro de ${nome}`}/> Selecionar</label>;
}
