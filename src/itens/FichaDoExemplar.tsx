/** Consulta ÚNICA de um item: catálogo, inventários, comércio, recipientes, tesouros e seletores usam este mesmo corpo. Muda só o que
 *  o item tem; propriedade vazia não aparece. Imagem ao lado do resumo, atributos em grade e a descrição na largura toda. */
import { useVersaoCatalogo } from '../catalogue/campanha';
import type { ReactNode } from 'react';
import { categoriaDaMesa, nomeDaCategoria } from '../catalogue/categorias-de-item';
import { exigeSintonia, idDasRegras, raridadeRotulo, srdItem } from '../catalogue/srd-2014-items';
import { atributosDoExemplar, descricaoDoExemplar, kg, naoIdentificado, pesoDoExemplar, raridadeVisivel, textoDoValor, valorDoExemplar, type ItemDoInventario } from './exemplar';
import { TextoDeItem } from './TextoDeItem';
import './itens.css';

const NO_RESUMO = ['Categoria', 'Raridade', 'Requisito', 'Valor'], EFEITOS = ['Cura', 'Bônus mágico'];
const pares = (lista: [string, string][], classe: string) => lista.length > 0 && <dl className={classe}>{lista.map(([r, v]) => <div key={r}><dt>{r}</dt><dd>{v}</dd></div>)}</dl>;

export function FichaDoExemplar({ item, situacao = false, imagem }: { item: ItemDoInventario; situacao?: boolean; imagem?: ReactNode }) {
  useVersaoCatalogo();
  const peso = pesoDoExemplar(item), descricao = descricaoDoExemplar(item), valor = valorDoExemplar(item), oculto = naoIdentificado(item);
  const atributos = atributosDoExemplar(item), raridade = raridadeVisivel(item), def = srdItem(idDasRegras(item));
  const muitos = item.quantity > 1;
  const categoria = oculto ? null : atributos.find(([r]) => r === 'Categoria')?.[1] ?? (def ? nomeDaCategoria(categoriaDaMesa(def)) : null);
  const resumo: [string, string][] = [];
  const original = !oculto && typeof item.customName === 'string' ? srdItem(item.itemId)?.nome : undefined;
  if (original && original !== item.customName) resumo.push(['Item original', original]);
  if (categoria) resumo.push(['Categoria', categoria]);
  if (raridade) resumo.push(['Raridade', raridadeRotulo(raridade as Parameters<typeof raridadeRotulo>[0])]);
  if (peso != null) resumo.push(['Peso', kg(peso) + (muitos ? ` cada · ${kg(peso * item.quantity)} no total` : '')]);
  if (valor) resumo.push(['Valor', textoDoValor(valor) + (muitos ? ` cada · ${textoDoValor(valor, item.quantity)} no total` : '')]);
  const estados = [
    oculto ? 'Não identificado' : null,
    situacao && item.equipped ? 'Equipado' : null,
    item.attuned ? 'Sintonizado' : !oculto && exigeSintonia(item) ? (situacao ? 'Requer sintonização (não sintonizado)' : 'Requer sintonização') : null,
  ].filter(Boolean);
  const propriedades = atributos.find(([r]) => r === 'Propriedades')?.[1];
  const mecanicos = atributos.filter(([r]) => !NO_RESUMO.includes(r) && !EFEITOS.includes(r) && r !== 'Propriedades');
  return <div className="consulta-item" data-raridade={raridade}>
    <div className="consulta-topo">
      {imagem && <div className="consulta-imagem">{imagem}</div>}
      <div className="consulta-resumo-caixa">
        {pares(resumo, 'consulta-resumo')}
        {estados.length > 0 && <p className="consulta-estados">{estados.join(' · ')}</p>}
      </div>
    </div>
    {pares(mecanicos, 'consulta-grade')}
    {propriedades && <p className="consulta-propriedades"><span>Propriedades</span> {propriedades}</p>}
    {pares(atributos.filter(([r]) => EFEITOS.includes(r)), 'consulta-grade consulta-efeitos')}
    {!oculto && item.efeitos && <section className="consulta-efeitos-texto"><h3>Efeitos</h3><p>{item.efeitos}</p></section>}
    {descricao && <TextoDeItem className="consulta-descricao" texto={descricao}/>}
  </div>;
}
