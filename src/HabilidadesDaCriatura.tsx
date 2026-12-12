/** Seção "Ações e habilidades" da edição de uma criatura de encontro: personaliza só esta instância, com o mesmo editor do Bestiário. */
import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import type { HabilidadesDaInstancia } from "./catalogue/sistemas/dnd5e-2014/esquemas";
import { EditorDeHabilidades } from "./compendio/EditorDeHabilidades";
import { carregarDefinicao, useDefinicoes } from "./compendio/definicoes";
import type { Monstro } from "./catalogue/sistemas/dnd5e-2014/esquemas";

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
    <p className="muted">{valor ? "Personalizadas só para esta criatura. O Bestiário e as outras criaturas do encontro não mudam; alterar um ataque não adiciona item ao tesouro." : "Usa as ações e habilidades originais do Bestiário."}</p>
    {falhou && <p role="alert" className="muted">Não foi possível carregar a criatura-base.</p>}
    {!valor && <button type="button" className="btn-secondary" disabled={!base} onClick={() => base && onChange({ tracos: structuredClone(base.tracos), acoes: structuredClone(base.acoes) })}>Personalizar ações e habilidades</button>}
    {valor && base && <>
      <EditorDeHabilidades tracos={valor.tracos} acoes={valor.acoes} criatura={base} onChange={patch => onChange({ ...valor, ...patch })}/>
      <button type="button" className="btn-secondary" onClick={() => onChange(null)}><RotateCcw size={14}/> Restaurar habilidades originais</button>
    </>}
  </section>;
}
