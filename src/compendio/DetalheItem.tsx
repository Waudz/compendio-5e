import { RetratoQuadrado } from "../RetratoCombate";
// Detalhe de um item do catálogo (usado no painel do Compêndio e na aba `item:<id>`). Mesma definição compartilhada com o criador e o inventário.
import { useAbrirEmAba } from "../abrirEmAba";
import { itemFacts, srdItem, srdItemFile, srdItemsCatalogue } from "../catalogue/srd-2014-items";
import type { SrdItem } from "../catalogue/item-schema";
import type { TabSpec } from "../workspace";
import { imagemDoItem } from "../ficha/imagensCatalogo";
import { TextoDeItem } from "../itens/TextoDeItem";

export const itemSpec = (id: string, nome: string): TabSpec => ({ kind: "item", ref: id, title: nome });

export function DetalheItem({ item, onOpenContent, descricao, mostrarImagem = true, personalizado = false }: { item: SrdItem; onOpenContent: (s: TabSpec) => void; /** Texto de um item personalizado. */ descricao?: string; mostrarImagem?: boolean; personalizado?: boolean }) {
  const { aoClicarDireito, aoClicar, aoBotaoDoMeio } = useAbrirEmAba();
  const desc = descricao ?? srdItemsCatalogue().definitions.find(d => d.ref.id === item.id)?.description ?? "";
  const arquivo = srdItemFile();
  const imagem = imagemDoItem(item.id);
  return <>
    {mostrarImagem && <div className="catalogo-imagem"><RetratoQuadrado src={imagem} tipo="avulso" tamanho={220}/></div>}
    <TextoDeItem texto={desc}/>
    <dl className="item-fatos">{itemFacts(item).map(([r, v]) => <div key={r}><dt>{r}</dt><dd>{v}</dd></div>)}</dl>
    {item.pacote && <section aria-label="Conteúdo do pacote"><h2>Conteúdo do pacote</h2>
      <ul>{item.pacote.map(c => { const parte = srdItem(c.id); const s = itemSpec(c.id, parte?.nome ?? c.id);
        return <li key={c.id}>{c.qtd} × <button type="button" className="link" onClick={e => {if(!aoClicar(e,s))onOpenContent(s);}} onAuxClick={e=>aoBotaoDoMeio(e,s)} onMouseDown={e=>{if(e.button===1)e.preventDefault();}} onContextMenu={e => aoClicarDireito(e, s)}>{parte?.nome ?? c.id}</button></li>; })}</ul></section>}
    {personalizado ? <p className="muted fonte">Conteúdo desta campanha.</p> : <><p className="muted fonte">Fonte: {arquivo.source.title}, revisão {arquivo.revision} · identificador <code>{`${arquivo.source.id}:item:${item.id}:${arquivo.revision}`}</code> · licença {arquivo.source.license}. Peso em kg e alcance em metros seguem a convenção do projeto.</p>
    <details className="muted"><summary>Atribuição</summary><p>{arquivo.source.attribution}</p></details></>}
  </>;
}
