/** Cartão de um exemplar, o mesmo na lista e na grade, no inventário do personagem e no do NPC. */
import type { MouseEvent, ReactNode } from 'react';
import './itens.css';
import { MenuDeAcoes, type AcaoDeMenu } from '../ui/MenuDeAcoes';
import { useVersaoCatalogo } from '../catalogue/campanha';
import { raridadeRotulo, srdItem } from '../catalogue/srd-2014-items';
import { rotuloDoTipo } from '../compendio/tiposDescoberta';
import { bonusMagico } from './identificacao';
import { efeitoDoExemplar, empilha, kg, naoIdentificado, raridadeVisivel, pesoDoExemplar, textoDoValor, valorDoExemplar, type ItemDoInventario } from './exemplar';
import { ControleDeQuantidade } from '../ui/ControleDeQuantidade';
import { dadosDaArma } from '../ficha/regrasFicha';
import { exigeSintonia, idDasRegras } from '../catalogue/srd-2014-items';
import { alternarPeloCartao, MarcaDeSelecao } from '../ui/SelecaoMultipla';

/** Dano versátil na forma curta da mesa, "1d6/1d8 contundente" (o segundo é com duas mãos); o texto completo fica nos detalhes. */
const comDuasMaos = (efeito: string, dado: string) => efeito.replace(/\d+d\d+/, um => `${um}/${dado}`);
const capitalizar = (t: string) => t.charAt(0).toLocaleUpperCase('pt-BR') + t.slice(1);

export function CartaoDoExemplar({ item, nome, quantidade, novo, imagem, documento, acaoRapida, acoes, onAbrir, extra, selecao, ilimitado, comercial = false, semEstoque = false }: {
  ilimitado?: boolean; comercial?: boolean;
  item: ItemDoInventario; nome: string; imagem: ReactNode; /** Tipo, quando o exemplar é um documento. */ documento?: string;
  acaoRapida?: ReactNode; acoes: AcaoDeMenu[]; onAbrir: () => void; extra?: ReactNode;
  /** Comércio com quantidade 0: a foto escurece (a linha continua clicável); o aviso fica ao lado do Vender no PC e sob o nome no celular (CSS). */ semEstoque?: boolean; /** Quem pode mudar a quantidade; só vale para item que empilha. */ quantidade?: { max: number; /** Comércio: 0 deixa o item na lista como "Sem estoque" (padrão 1: zerar descarta). */ min?: number; onAjustar: (diferenca: number) => void; onZerar: () => void };
  /** Recebido há pouco; "recente" é o último, para onde o aviso rola. */ novo?: "recente" | "sim";
  /** Seleção múltipla (movimentações): a caixa fica no canto e não interfere no clique que abre os detalhes. */ selecao?: { marcado: boolean; onAlternar: () => void };
}) {
  useVersaoCatalogo();
  const peso = pesoDoExemplar(item), efeito = documento ? null : efeitoDoExemplar(item), oculto = naoIdentificado(item), valor = documento ? undefined : valorDoExemplar(item);
  const nomeOriginal = !documento && !oculto && typeof item.customName === 'string' ? srdItem(item.itemId)?.nome : undefined;
  const duasMaos = documento ? undefined : dadosDaArma(idDasRegras(item))?.duasMaos;
  const detalhes = [raridadeVisivel(item) ? capitalizar(raridadeRotulo(raridadeVisivel(item) as Parameters<typeof raridadeRotulo>[0])) : null, peso != null ? `${kg(peso)}${item.quantity > 1 ? '/un.' : ''}` : null, valor && !comercial ? `${textoDoValor(valor)}${item.quantity > 1 ? '/un.' : ''}` : null].filter(Boolean).join(' · ');
  // quantidade à direita, antes das reticências: alinhada em todos os cartões, com a ação (Usar, Equipar) à esquerda dela
  const comControle = !ilimitado && !!quantidade && !selecao && empilha(item);
  return <LinhaDeInventario className={semEstoque ? 'sem-estoque' : undefined} nome={nomeOriginal && nomeOriginal !== nome ? nomeOriginal : nome} imagem={imagem} onAbrir={onAbrir} equipamento={item.equipped} raridade={documento ? undefined : raridadeVisivel(item)} contagem={ilimitado?undefined:item.quantity}
    selecao={selecao} novo={novo} acoes={acoes} controles={<>{acaoRapida ?? <span/>}{extra}{comControle && <ControleDeQuantidade valor={item.quantity} min={quantidade.min} max={quantidade.max} rotulo={nome} onAjustar={quantidade.onAjustar} onZerar={quantidade.onZerar}/>}</>}>
      {documento ? <p>{rotuloDoTipo(documento)}</p> : <>
        {nomeOriginal && nomeOriginal !== nome && <p>{nome}</p>}
        {efeito && <p className="item-efeito" title={duasMaos ? `${duasMaos} com duas mãos` : undefined}>{duasMaos ? comDuasMaos(efeito, duasMaos) : efeito}{!oculto && bonusMagico(item.itemId) > 0 && ` · +${bonusMagico(item.itemId)} mágico`}</p>}
        {semEstoque && <p className="item-estado item-estado-sem">Sem estoque</p>}
        {oculto && <p className="item-estado">Não identificado</p>}
        {/* com um botão de ação no rodapé, é ele que mostra "Equipado" */}
        {item.equipped && !acaoRapida && <p className="item-estado">Equipado</p>}
        {item.attuned ? <p className="item-estado">Sintonizado</p> : !oculto && exigeSintonia(item) && <p className="item-estado">Requer sintonização</p>}
        <p>{detalhes}{!comControle && <>{' '}<span className="item-quantidade" aria-label={ilimitado?'Estoque ilimitado':`Quantidade: ${item.quantity}`}>{ilimitado?'∞':`×${item.quantity}`}</span></>}</p>
      </>}
  </LinhaDeInventario>;
}

/** A estrutura visual única de um item. Inventários, comércio, tesouros, catálogo e seletores usam esta mesma linha ou cartão. */
export function LinhaDeInventario({ nome, imagem, onAbrir, equipamento, novo, selecao, acoes = [], controles, children, raridade, contagem, rotuloAbrir, semRotulo, classeAbrir, eventos, className, pressionado }: {
  nome: ReactNode; imagem: ReactNode; onAbrir?: (e: MouseEvent) => void; equipamento?: boolean;
  novo?: "recente" | "sim"; selecao?: { marcado: boolean; onAlternar: () => void }; acoes?: AcaoDeMenu[];
  controles?: ReactNode; children?: ReactNode; /** Colore só o nome. */ raridade?: string; /** Aparece sobre a imagem na grade. */ contagem?: number;
  rotuloAbrir?: string; pressionado?: boolean; /** O nome acessível é o texto visível. */ semRotulo?: boolean; classeAbrir?: string; className?: string;
  eventos?: { onAuxClick?: (e: MouseEvent) => void; onContextMenu?: (e: MouseEvent) => void; onMouseDown?: (e: MouseEvent) => void };
}) {
  const texto = typeof nome === "string" ? nome : rotuloAbrir ?? "item";
  const identidade = <><span className="item-figura">{imagem}{contagem != null && contagem > 1 && <span className="item-qtd-selo" aria-hidden="true">×{contagem}</span>}</span><span className="item-nome">{nome}</span></>;
  return <li className={['item-cartao', equipamento && 'equipado', selecao && 'com-selecao', selecao?.marcado && 'selecionado', className].filter(Boolean).join(' ')}
    data-novo={novo} data-raridade={raridade} aria-label={semRotulo ? undefined : texto} onClickCapture={alternarPeloCartao(selecao?.onAlternar)}>
    {novo && <span className="selo-novo">Novo</span>}
    {selecao && <MarcaDeSelecao marcado={selecao.marcado} onAlternar={selecao.onAlternar} rotulo={`Selecionar ${texto}`}/>}
    {onAbrir ? <button type="button" className={'item-abrir' + (classeAbrir ? ' ' + classeAbrir : '')} aria-label={semRotulo ? undefined : rotuloAbrir ?? `Detalhes de ${texto}`} onClick={onAbrir} aria-pressed={pressionado} {...eventos}>{identidade}</button>
      : <div className="item-abrir">{identidade}</div>}
    <div className="item-dados" onClick={onAbrir}>{children}</div>
    <div className="item-rodape">
      {controles}
      {acoes.length > 0 && <span className="item-menu"><MenuDeAcoes titulo={texto} rotulo={`Ações de ${texto}`} acoes={acoes}/></span>}
    </div>
  </li>;
}
