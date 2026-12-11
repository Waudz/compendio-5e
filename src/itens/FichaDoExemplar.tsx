import { srdItem } from '../catalogue/srd-2014-items';
/** Atributos, propriedades e descrição de um exemplar: a mesma consulta no inventário, na entrega e no loot. */
import { atributosDoExemplar, descricaoDoExemplar, kg, naoIdentificado, pesoDoExemplar, textoDoValor, valorDoExemplar, type ItemDoInventario } from './exemplar';
import { TextoDeItem } from './TextoDeItem';

export function FichaDoExemplar({ item, situacao = false }: { item: ItemDoInventario; situacao?: boolean }) {
  const peso = pesoDoExemplar(item), descricao = descricaoDoExemplar(item), valor = valorDoExemplar(item);
  return <>
    <dl className="ficha-dados">
      {atributosDoExemplar(item).filter(([r]) => r !== 'Valor').map(([r, v]) => <div className="ficha-par" key={r}><dt>{r}</dt><dd>{v}</dd></div>)}
      {peso != null && <div className="ficha-par"><dt>Peso</dt><dd>{kg(peso)} cada{item.quantity > 1 ? ` · ${kg(peso * item.quantity)} no total` : ''}</dd></div>}
      {valor && <div className="ficha-par"><dt>Valor</dt><dd>{textoDoValor(valor)} cada{item.quantity > 1 ? ` · ${textoDoValor(valor, item.quantity)} no total` : ''}</dd></div>}
      {situacao && item.equipped && <div className="ficha-par"><dt>Situação</dt><dd>Equipado</dd></div>}
      {situacao && (item.attuned || (!naoIdentificado(item) && srdItem(item.itemId)?.sintonia)) && <div className="ficha-par"><dt>Sintonização</dt><dd>{item.attuned ? 'Sintonizado' : 'Não sintonizado'}</dd></div>}
    </dl>
    {descricao && <TextoDeItem className="janela-descricao" texto={descricao}/>}
  </>;
}
