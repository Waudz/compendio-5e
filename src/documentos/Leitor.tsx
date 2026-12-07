/** Leitura de um Documento: a mesma no inventário (do personagem e do NPC) e no Compêndio. Nunca recebe observações do mestre. */
import { ScrollText } from 'lucide-react';
import { useAbrirEmAba } from '../abrirEmAba';
import { temConteudo } from '../ConteudoLeve';
import type { BlocoTexto } from '../inicio';
import type { TabSpec } from '../workspace';
import { BlocosComReferencias } from '../compendio/referencias';
import type { Documento } from '../compendio/conhecimento';
import { useDocumentos } from '../compendio/dadosDaCampanha';
import { useCapaPadrao } from '../compendio/imagensDaCampanha';
import { ImagemConhecida } from '../compendio/RegistrosCampanha';
import { ROTULO_DO_PAPEL, rotuloDoTipo } from '../compendio/tiposDescoberta';
import './leitor.css';

/** O texto do documento, na área de pergaminho. */
export function TextoDoDocumento({ blocos, onAbrir }: { blocos: BlocoTexto[]; onAbrir?: (s: TabSpec) => void }) {
  if (!temConteudo(blocos)) return null;
  return <section className="documento-pergaminho" aria-label="Conteúdo"><div className="documento-leitura-corpo"><BlocosComReferencias blocos={blocos} onAbrir={onAbrir}/></div></section>;
}

export function ImagemDoDocumento({ doc, tamanho = 160 }: { doc: Documento; tamanho?: number }) {
  const capas = useCapaPadrao(), arquivo = doc.imagePath ?? doc.coverPath;
  if (arquivo) return <span className="item-imagem"><ImagemConhecida path={arquivo} framing={doc.framing} tamanho={tamanho} ampliar={tamanho > 100 ? doc.title : undefined}/></span>;
  const capa = capas.resolver({ tipo: doc.type, coverType: doc.coverType, coverItem: doc.coverItem });
  const url = capa && ('item' in capa ? capa.item : 'padrao' in capa ? capa.padrao : null);
  return <span className="item-imagem">{url ? <img src={url} alt="" loading="lazy"/> : <ScrollText aria-hidden="true"/>}</span>;
}

export function LeitorDocumento({ doc }: { doc: Documento }) {
  const nav = useAbrirEmAba();
  const pessoas = (['author', 'recipient', 'creator'] as const).filter(p => doc.people?.[p]);
  return <article className="documento-leitor">
    <ImagemDoDocumento doc={doc}/>
    <p className="muted">{rotuloDoTipo(doc.type)}</p>
    {pessoas.length > 0 && <dl className="ficha-dados">{pessoas.map(p => <div className="ficha-par" key={p}><dt>{ROTULO_DO_PAPEL[p]}</dt><dd>{doc.people![p]}</dd></div>)}</dl>}
    <TextoDoDocumento blocos={doc.content ?? []} onAbrir={nav.disponivel ? nav.abrir : undefined}/>
  </article>;
}

/** O documento que um exemplar de inventário representa, entre os que quem olha pode ler. */
export function useDocumentoDoExemplar() {
  const { dados, pronto, reler } = useDocumentos();
  const de = (i: { itemId: string; objectId?: string }) => dados?.find(d => (!!i.objectId && d.objectId === i.objectId) || (i.itemId.startsWith('custom-desc-') && d.definitionId === i.itemId));
  return { de, lista: dados, pronto, reler };
}
