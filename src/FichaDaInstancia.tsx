// Ficha completa de uma criatura em jogo: o mesmo componente do Bestiário, com os dados desta instância por cima.
import { useEffect, useState } from "react";
import { carregarDefinicao, useDefinicoes, type Definicao } from "./compendio/definicoes";
import { FichaMonstro } from "./compendio/FichaMonstro";
import { Modal } from "./ui/Modal";

export type Instancia = { pv?: number; pvMax?: number; temp?: number; ca?: number; notas?: string; iniciativa?: number; condicoes?: string[]; tesouro?: string[] };

export function FichaDaInstancia({ monstroId, nome, instancia, onFechar, onEditar, onTesouro, resumoTesouro, tesouroLista }: { /** Nos Encontros o tesouro e as condições de obtenção vêm primeiro; na Iniciativa, a ficha. */ tesouroLista?: { id: string; texto: string }[]; monstroId: string; nome: string; instancia: Instancia; onFechar: () => void; onEditar?: () => void; onTesouro?: () => void; resumoTesouro?: string }) {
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
  const max = instancia.pvMax ?? base?.pv, pv = instancia.pv ?? max;
  const monstro = base && { ...base, ...(max ? { pv: max } : {}), ...(instancia.ca !== undefined ? { ca: instancia.ca } : {}) };
  return <Modal titulo={`Ficha de ${nome}`} onFechar={onFechar} largura={960} sistema="sistema-dnd">
    <section className="ficha-instancia" aria-label="Nesta criatura">
      {tesouroLista && <section aria-label="Tesouro desta criatura"><h3>Tesouro</h3>{tesouroLista.length ? <ul>{tesouroLista.map(l => <li key={l.id}>{l.texto}</li>)}</ul> : <p className="muted">Sem tesouro definido.</p>}</section>}
      <dl className="enc-editar-numeros">
        {max !== undefined && <div><dt>PV</dt><dd>{pv}/{max}{instancia.temp ? ` (+${instancia.temp})` : ""}</dd></div>}
        {instancia.iniciativa !== undefined && <div><dt>Iniciativa</dt><dd>{instancia.iniciativa}</dd></div>}
        {!!instancia.condicoes?.length && <div><dt>Condições</dt><dd>{instancia.condicoes.join(", ")}</dd></div>}
      </dl>
      {instancia.notas && <p>{instancia.notas}</p>}
      {(onEditar || onTesouro) && <div className="enc-cabecalho-acoes">
        {onTesouro && <button type="button" className="btn-secondary" onClick={onTesouro}>Tesouro{resumoTesouro ? ` · ${resumoTesouro}` : ""}</button>}
        {onEditar && <button type="button" className="btn-secondary" onClick={onEditar}>Editar</button>}</div>}
    </section>
    {monstro ? <FichaMonstro monstro={monstro} nome={nome} personalizado memoria={`instancia:${monstroId}`}
      terceira={{ id: "bestiario", rotulo: "Bestiário", conteudo: <p className="muted">{monstro.nome}: criatura-base desta instância.</p> }}/>
      : <p role="status">{dados?.erro ?? (dados ? "Criatura-base não encontrada." : "Carregando ficha…")}</p>}
  </Modal>;
}
