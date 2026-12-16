/** A janela completa de um exemplar: a consulta única do item, a quantidade e as ações, sem passar pelo Compêndio. As ações são as
 *  mesmas do menu de reticências (uma definição só): as principais viram botões e as demais ficam no menu. */
import { Minus, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Modal } from '../ui/Modal';
import './entrega.css';
import { MenuDeAcoes, type AcaoDeMenu } from '../ui/MenuDeAcoes';
import { type ItemDoInventario } from './exemplar';
import { FichaDoExemplar } from './FichaDoExemplar';
import { ImagemDoExemplar } from './ImagemDoExemplar';

const PRINCIPAIS = /^(Equipar|Desequipar|Usar|Consumir|Sintonizar|Encerrar sintonização|Identificar|Mostrar o objeto|Comprar)/;

export function JanelaDoExemplar({ item, nome, acoes, onFechar, quantidade, documento, notas, anfitriao }: {
  /** No painel lateral (computador): desenha aqui, sem janela. */ anfitriao?: HTMLElement | null;
  item: ItemDoInventario; nome: string; acoes: AcaoDeMenu[]; onFechar: () => void;
  /** Controles de unidades; ausentes em documentos e onde a quantidade não muda. */
  quantidade?: { menos?: () => void; mais?: () => void };
  /** O leitor do documento substitui a ficha de equipamento. */
  documento?: ReactNode; notas?: ReactNode;
}) {
  const visiveis = acoes.filter(a => !a.desabilitada);
  const principais = visiveis.filter(a => PRINCIPAIS.test(a.rotulo)), demais = visiveis.filter(a => !PRINCIPAIS.test(a.rotulo));
  const rodape = (!!quantidade && !documento) || visiveis.length > 0;
  const controles = rodape ? <div className="consulta-rodape">
    {quantidade && !documento && <div className="janela-quantidade" role="group" aria-label="Quantidade">
      <button type="button" className="btn-secondary" aria-label="Remover uma unidade" disabled={!quantidade.menos} onClick={quantidade.menos}><Minus size={14} aria-hidden="true"/></button>
      <strong data-testid="quantidade-do-item">{item.quantity}</strong>
      <button type="button" className="btn-secondary" aria-label="Adicionar uma unidade" disabled={!quantidade.mais} onClick={quantidade.mais}><Plus size={14} aria-hidden="true"/></button>
    </div>}
    {principais.map(a => <button key={a.rotulo} type="button" className="btn-secondary" onClick={a.acao}><a.icone size={14} aria-hidden="true"/> {a.rotulo}</button>)}
    {demais.length > 0 && <MenuDeAcoes titulo={nome} rotulo={`Mais ações de ${nome}`} acoes={demais}/>}
  </div> : undefined;
  const corpo = <div className="janela-exemplar">
    {documento ?? <>
      <FichaDoExemplar item={item} situacao imagem={<ImagemDoExemplar itemId={item.itemId} baseItemId={item.baseItemId} imageId={item.imageId} proprio={item.proprio} nome={nome}/>}/>
      {!quantidade && item.quantity > 1 && <p>Quantidade: {item.quantity}</p>}
      {notas}
    </>}
  </div>;
  if (anfitriao) return createPortal(<div className="exemplar-painel"><h2>{nome}</h2>{corpo}{controles}</div>, anfitriao);
  return <Modal titulo={nome} onFechar={onFechar} largura={520} sistema="sistema-dnd" acoes={controles}>{corpo}</Modal>;
}
