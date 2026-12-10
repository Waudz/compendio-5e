/** A janela completa de um exemplar: tudo o que se sabe dele e as ações, sem passar pelo Compêndio. As ações são as mesmas do menu
 *  de reticências (uma definição só); quem abre decide quais existem. */
import { Minus, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { Modal } from '../ui/Modal';
import './entrega.css';
import type { AcaoDeMenu } from '../ui/MenuDeAcoes';
import { naoIdentificado, type ItemDoInventario } from './exemplar';
import { FichaDoExemplar } from './FichaDoExemplar';
import { ImagemDoExemplar } from './ImagemDoExemplar';

export function JanelaDoExemplar({ item, nome, acoes, onFechar, quantidade, documento, notas }: {
  item: ItemDoInventario; nome: string; acoes: AcaoDeMenu[]; onFechar: () => void;
  /** Controles de unidades; ausentes em documentos e onde a quantidade não muda. */
  quantidade?: { menos?: () => void; mais?: () => void };
  /** O leitor do documento substitui a ficha de equipamento. */
  documento?: ReactNode; notas?: ReactNode;
}) {
  const oculto = naoIdentificado(item);
  const visiveis = acoes.filter(a => !a.desabilitada);
  return <Modal titulo={nome} onFechar={onFechar} largura={560} sistema="sistema-dnd">
    <div className="janela-exemplar">
      {documento ?? <>
        <ImagemDoExemplar itemId={item.itemId} baseItemId={item.baseItemId} imageId={item.imageId} proprio={item.proprio} nome={nome}/>
        {oculto && <p className="item-estado">Item não identificado</p>}
        <FichaDoExemplar item={item} situacao/>
        {quantidade ? <div className="janela-quantidade" role="group" aria-label="Quantidade">
          <span>Quantidade</span>
          <button type="button" className="btn-secondary" aria-label="Remover uma unidade" disabled={!quantidade.menos} onClick={quantidade.menos}><Minus size={14} aria-hidden="true"/></button>
          <strong data-testid="quantidade-do-item">{item.quantity}</strong>
          <button type="button" className="btn-secondary" aria-label="Adicionar uma unidade" disabled={!quantidade.mais} onClick={quantidade.mais}><Plus size={14} aria-hidden="true"/></button>
        </div> : <p>Quantidade: {item.quantity}</p>}
        {notas}
      </>}
      {visiveis.length > 0 && <div className="janela-acoes-item">{visiveis.map(a => <button key={a.rotulo} type="button" className={'btn-secondary' + (a.perigo ? ' danger' : '')} onClick={a.acao}><a.icone size={14} aria-hidden="true"/> {a.rotulo}</button>)}</div>}
    </div>
  </Modal>;
}
