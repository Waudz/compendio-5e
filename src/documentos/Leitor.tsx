/** Leitura de um Documento: a mesma no inventário (do personagem e do NPC) e no Compêndio. Nunca recebe observações do mestre. */
import type { ReactNode } from 'react';
import type { Documento } from '../compendio/conhecimento';
import { useDocumentos } from '../compendio/dadosDaCampanha';
import { useCapaPadrao } from '../compendio/imagensDaCampanha';
import { ImagemConhecida } from '../compendio/RegistrosCampanha';
import { ROTULO_DO_PAPEL, rotuloDoTipo } from '../compendio/tiposDescoberta';
import { deBlocos } from '../registros';
import './leitor.css';

/** O texto do documento. `render` acrescenta os links das citações onde há para onde ir. */
export function TextoDoDocumento({ texto, render }: { texto: string; render?: (t: string) => ReactNode }) {
  if (!texto.trim()) return null;
  return <section className="documento-texto" aria-label="Conteúdo"><h2>Conteúdo</h2>{render ? render(texto) : <p>{texto.replace(/@\[([^\]\n]{1,120})\]\([0-9a-fA-F-]{36}\)/g, '$1')}</p>}</section>;
}

export function ImagemDoDocumento({ doc, tamanho = 160 }: { doc: Documento; tamanho?: number }) {
  const capas = useCapaPadrao(), arquivo = doc.imagePath ?? doc.coverPath;
  if (arquivo) return <span className="item-imagem"><ImagemConhecida path={arquivo} framing={doc.framing} tamanho={tamanho} ampliar={tamanho > 100 ? doc.title : undefined}/></span>;
  const capa = capas.resolver({ tipo: doc.type, coverType: doc.coverType, coverItem: doc.coverItem });
  const url = capa && ('item' in capa ? capa.item : 'padrao' in capa ? capa.padrao : null);
  return <span className="item-imagem">{url && <img src={url} alt="" loading="lazy"/>}</span>;
}

export function LeitorDocumento({ doc }: { doc: Documento }) {
  const pessoas = (['author', 'recipient', 'creator'] as const).filter(p => doc.people?.[p]);
  return <article className="documento-leitor">
    <ImagemDoDocumento doc={doc}/>
    <p className="muted">{rotuloDoTipo(doc.type)}</p>
    {pessoas.length > 0 && <dl className="ficha-dados">{pessoas.map(p => <div className="ficha-par" key={p}><dt>{ROTULO_DO_PAPEL[p]}</dt><dd>{doc.people![p]}</dd></div>)}</dl>}
    <TextoDoDocumento texto={deBlocos(doc.content ?? [])}/>
  </article>;
}

/** O documento que um exemplar de inventário representa, entre os que quem olha pode ler. */
export function useDocumentoDoExemplar() {
  const { dados, pronto, reler } = useDocumentos();
  const de = (i: { itemId: string; objectId?: string }) => dados?.find(d => (!!i.objectId && d.objectId === i.objectId) || (i.itemId.startsWith('custom-desc-') && d.definitionId === i.itemId));
  return { de, lista: dados, pronto, reler };
}
