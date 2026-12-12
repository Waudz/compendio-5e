/** Seção "Ações e habilidades" da edição de uma criatura de encontro: personaliza só esta instância, com o mesmo editor do Bestiário. */
import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import type { HabilidadesDaInstancia } from "./catalogue/sistemas/dnd5e-2014/esquemas";
import { EditorDeHabilidades } from "./compendio/EditorDeHabilidades";
import { carregarDefinicao, useDefinicoes } from "./compendio/definicoes";
import type { Monstro } from "./catalogue/sistemas/dnd5e-2014/esquemas";

/** A ÚNICA resolução das ações e características de uma criatura em jogo: as da instância, quando existem (mesmo vazias), senão as do Bestiário.
 *  Consulta, página da criatura, Iniciativa e encontro passam por aqui (via `FichaDaInstancia`); nenhuma tela mescla por conta própria. */
export const comHabilidadesDaInstancia = <T extends Pick<Monstro, "tracos" | "acoes">>(base: T, h?: HabilidadesDaInstancia | null): T => (h ? { ...base, tracos: h.tracos, acoes: h.acoes } : base);

/** Igual ao que já vem do Bestiário: não precisa guardar nada na criatura. */
export const igualAoOriginal = (h: HabilidadesDaInstancia, base: Pick<Monstro, "tracos" | "acoes">) => JSON.stringify(h) === JSON.stringify({ tracos: base.tracos, acoes: base.acoes });

export function SecaoDeHabilidades({ monstroId, valor, onChange }: { monstroId: string; valor: HabilidadesDaInstancia | null; onChange: (v: HabilidadesDaInstancia | null) => void }) {
  const definicoes = useDefinicoes();
  const [base, setBase] = useState<Monstro>(), [falhou, setFalhou] = useState(false);
  useEffect(() => {
    if (definicoes.carregando) return;
    let vivo = true;
    carregarDefinicao("monster", monstroId, definicoes.lista).then(d => { if (vivo && d?.kind === "monster") setBase(d.monstro); }, () => { if (vivo) setFalhou(true); });
    return () => { vivo = false; };
  }, [monstroId, definicoes.carregando, definicoes.lista]);
  return <section className="loot-config-secao" aria-label="Ações e habilidades"><h4>Ações e habilidades</h4>
    {!valor && <p className="muted">Usa as ações e habilidades do Bestiário.</p>}
    {falhou && <p role="alert" className="muted">Não foi possível carregar a criatura-base.</p>}
    {!valor && <button type="button" className="btn-secondary" disabled={!base} onClick={() => base && onChange({ tracos: structuredClone(base.tracos), acoes: structuredClone(base.acoes) })}>Personalizar ações e habilidades</button>}
    {valor && base && <>
      <EditorDeHabilidades tracos={valor.tracos} acoes={valor.acoes} criatura={base} onChange={patch => onChange({ ...valor, ...patch })}/>
      <button type="button" className="btn-secondary" onClick={() => onChange(null)}><RotateCcw size={14}/> Restaurar habilidades originais</button>
    </>}
  </section>;
}
