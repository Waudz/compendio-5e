// Ficha completa de uma criatura em jogo: o MESMO componente do Bestiário, com os dados reais da instância (PV, iniciativa, condições,
// CA e PV máximos ajustados) e, como abas da própria ficha, o Tesouro e as Notas. Não há janela intermediária.
import { useEffect, useState, type ReactNode } from "react";
import { carregarDefinicao, useDefinicoes, type Definicao } from "./compendio/definicoes";
import { FichaMonstro } from "./compendio/FichaMonstro";
import { AbasExtrasContext, type AbaExtra } from "./ficha/abasExtras";
import { Modal } from "./ui/Modal";

export type Instancia = { pv?: number; pvMax?: number; temp?: number; ca?: number; notas?: string; iniciativa?: number; condicoes?: string[]; tesouro?: string[]; situacao?: string };

export function FichaDaInstancia({ monstroId, nome, instancia, onFechar, onEditar, tesouro, abrirNoTesouro }: {
  monstroId: string; nome: string; instancia: Instancia; onFechar: () => void; onEditar?: () => void;
  /** Conteúdo da aba Tesouro (o mesmo do tesouro da criatura). */ tesouro?: ReactNode; /** Nos Encontros a ficha abre no Tesouro; na Iniciativa, na ficha. */ abrirNoTesouro?: boolean;
}) {
  const definicoes = useDefinicoes();
  const [dados, setDados] = useState<{ definicao?: Definicao; erro?: string }>();
  useEffect(() => {
    if (definicoes.carregando) return;
    let vivo = true;
    void carregarDefinicao("monster", monstroId, definicoes.lista).then(
      definicao => { if (vivo) setDados({ definicao }); },
      () => { if (vivo) setDados({ erro: "Não foi possível carregar a ficha desta criatura." }); });
    return () => { vivo = false; };
  }, [monstroId, definicoes.carregando, definicoes.lista]);
  const base = dados?.definicao?.kind === "monster" ? dados.definicao.monstro : undefined;
  const max = instancia.pvMax ?? base?.pv;
  const monstro = base && { ...base, ...(max ? { pv: max } : {}), ...(instancia.ca !== undefined ? { ca: instancia.ca } : {}) };
  const extras: AbaExtra[] = [...(tesouro ? [{ id: "tesouro", rotulo: "Tesouro", conteudo: <div className="ficha-pilha">{tesouro}</div> }] : []),
    ...(instancia.notas ? [{ id: "notas", rotulo: "Notas", conteudo: <div className="ficha-pilha"><p>{instancia.notas}</p></div> }] : [])];
  return <Modal titulo={`Ficha de ${nome}`} onFechar={onFechar} largura={1040} sistema="sistema-dnd">
    {monstro ? <AbasExtrasContext.Provider value={extras}>
      <FichaMonstro monstro={monstro} nome={nome} personalizado memoria={`instancia:${monstroId}:${abrirNoTesouro ? "t" : "f"}`} abaInicial={abrirNoTesouro && tesouro ? "tesouro" : undefined}
        instancia={{ pv: instancia.pv ?? max, temp: instancia.temp, iniciativa: instancia.iniciativa, condicoes: instancia.condicoes, situacao: instancia.situacao }}
        acoes={onEditar ? <button type="button" className="ficha-botao" onClick={onEditar}>Editar criatura</button> : undefined}/>
    </AbasExtrasContext.Provider> : <p role="status">{dados?.erro ?? (dados ? "Criatura-base não encontrada." : "Carregando ficha…")}</p>}
  </Modal>;
}
