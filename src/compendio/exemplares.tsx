/** O que os inventários de personagens e de NPCs compartilham sobre o exemplar de uma Descoberta: qual é, a capa autorizada e
 *  os dados autorizados dele. A aquisição de documentos fica em src/documentos. */
import type { ReactNode } from 'react';
import { itemDaCampanha } from '../catalogue/campanha';
import { type ObjetoDeDescoberta } from './conhecimento';
import { useObjetos } from './dadosDaCampanha';
import { useCapaPadrao } from './imagensDaCampanha';
import { ImagemConhecida } from './RegistrosCampanha';

export type Exemplar = { itemId: string; objectId?: string };

export function useExemplares() {
  const objetos = useObjetos(), capas = useCapaPadrao();
  const oculto = (i: Exemplar) => !!itemDaCampanha(i.itemId)?.mascara;
  /** O nome no inventário acompanha o conhecimento: com a Descoberta liberada, o nome autorizado dela; senão, o do objeto físico. */
  const nome = (i: Exemplar): string | undefined => (oculto(i) ? undefined : descobertaDe(i)?.title);
  /** A Descoberta deste exemplar, só quando quem olha pode conhecê-la. */
  const descobertaDe = (i: Exemplar): ObjetoDeDescoberta | undefined =>
    objetos.dados.find(o => (!!i.objectId && o.objectId === i.objectId) || (i.itemId.startsWith('custom-desc-') && o.definitionId === i.itemId));
  /** `undefined`: vale a imagem comum do item; `null`: este exemplar não tem imagem. Item não identificado nunca ganha capa. */
  const imagem = (i: Exemplar, tamanho = 64): ReactNode | null | undefined => {
    const d = descobertaDe(i);
    if (!d || oculto(i)) return undefined;
    const capa = capas.resolver({ ...d, tipo: d.type });
    if (!capa) return null;
    if ('arquivo' in capa) return <span className="item-imagem"><ImagemConhecida path={capa.arquivo} framing={capa.framing} tamanho={tamanho}/></span>;
    return <span className="item-imagem"><img src={'item' in capa ? capa.item : capa.padrao} alt="" loading="lazy"/></span>;
  };
  return { descobertaDe, imagem, oculto, nome, pronto: objetos.pronto };
}
