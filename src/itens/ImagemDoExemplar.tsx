import type { ReactNode } from "react";
import { ImagemDoDocumento } from "../documentos/Leitor";
import { useDocumentosParaAdicionar } from "../documentos/AquisicaoDeDocumento";
import { Coins, Package, ScrollText } from 'lucide-react';
import { useState } from 'react';
import { categoriaDoItem } from '../ficha/estadoJogo';
import { idDasRegras, srdItem } from '../catalogue/srd-2014-items';
import { iconeDaCategoria, iconeDeItem } from '../ui/iconesDeEntidade';
import type { LinhaLoot } from '../loot';
import { imagemDoExemplar } from './exemplar';
import { useImagemDeItem } from './imagensDeItens';
import type { DadosProprios } from './proprio';

/** Imagem do exemplar: a aparência própria (`imageId`), o padrão da galeria do item na campanha, a imagem do catálogo (ou da base
 *  mundana) e, por fim, o ícone da categoria. Enquanto a galeria carrega o espaço fica neutro, sem mostrar a imagem errada primeiro. */
export function ImagemDoExemplar({ itemId, baseItemId, imageId, proprio, nome: nomeProprio = '' }: { itemId: string; baseItemId?: string; imageId?: string; proprio?: DadosProprios; /** Nome do item próprio, para escolher o ícone. */ nome?: string }) {
  const [falhou, setFalhou] = useState<string>(), propria = useImagemDeItem(itemId, imageId);
  const url = propria === undefined ? null : propria ?? imagemDoExemplar({ itemId, baseItemId }), cat = categoriaDoItem(idDasRegras({ itemId, baseItemId }));
  const nome = srdItem(idDasRegras({ itemId, baseItemId }))?.nome ?? '';
  const Icone = iconeDeItem(nome, srdItem(itemId)?.categoria === 'tesouro' ? 'tesouro' : srdItem(itemId)?.categoria === 'missao' ? 'missao' : cat === 'armas' ? 'Arma' : cat === 'protecao' ? 'Armadura' : cat === 'consumiveis' ? 'Poção' : '');
  if (proprio) {
    const DoProprio = proprio.categoria !== 'outro' && !['equipamento', 'arma', 'armadura', 'pocao'].includes(proprio.categoria) ? iconeDaCategoria(proprio.categoria) : iconeDeItem(nomeProprio, proprio.categoria === 'pocao' ? 'Poção' : proprio.categoria === 'arma' ? 'Arma' : proprio.categoria === 'armadura' ? 'Armadura' : '');
    return <span className="item-imagem">{proprio.imagem ? <img src={proprio.imagem} alt="" loading="lazy"/> : <DoProprio aria-hidden="true"/>}</span>;
  }
  if (propria === undefined && (itemId || imageId)) return <span className="item-imagem item-imagem-carregando" aria-hidden="true"/>;   // item avulso, sem catálogo nem aparência: o ícone padrão já serve
  return <span className="item-imagem">{url && falhou !== url ? <img src={url} alt="" loading="lazy" onError={() => setFalhou(url)}/> : <Icone aria-hidden="true"/>}</span>;
}

/** Documento no loot: a capa ou o ícone do tipo (Diário, Carta, Mapa…), como em qualquer inventário. */
function ImagemDeDocumentoDoLoot({ descobertaId, reserva }: { descobertaId: string; reserva: ReactNode }) {
  const doc = useDocumentosParaAdicionar(true).find(d => d.entryId === descobertaId);
  return <>{doc ? <ImagemDoDocumento doc={doc} tamanho={64}/> : reserva}</>;
}
const ImagemComum = ({ linha: l }: { linha: Pick<LinhaLoot, "itemId" | "baseItemId" | "descobertaId" | "moeda" | "imageId"> }) => l.itemId && !l.descobertaId ? <ImagemDoExemplar itemId={l.itemId} baseItemId={l.baseItemId} imageId={l.imageId}/> : <span className="item-imagem" aria-hidden="true">{l.descobertaId ? <ScrollText aria-hidden="true"/> : l.moeda ? <Coins aria-hidden="true"/> : <Package aria-hidden="true"/>}</span>;
export const ImagemDoTesouro = (p: Parameters<typeof ImagemComum>[0]) => (p.linha.descobertaId ? <ImagemDeDocumentoDoLoot descobertaId={p.linha.descobertaId} reserva={<ImagemComum {...p}/>}/> : <ImagemComum {...p}/>);
