import { Backpack, FlaskConical, Shield, Swords } from 'lucide-react';
import { useState } from 'react';
import { categoriaDoItem } from '../ficha/estadoJogo';
import { idDasRegras } from '../catalogue/srd-2014-items';
import { imagemDoExemplar } from './exemplar';

/** Imagem do item (ou da base mundana); sem imagem, ou se ela não carregar, o ícone da categoria. */
export function ImagemDoExemplar({ itemId, baseItemId }: { itemId: string; baseItemId?: string }) {
  const [falhou, setFalhou] = useState<string>(), url = imagemDoExemplar({ itemId, baseItemId }), cat = categoriaDoItem(idDasRegras({ itemId, baseItemId }));
  const Icone = cat === 'armas' ? Swords : cat === 'protecao' ? Shield : cat === 'consumiveis' ? FlaskConical : Backpack;
  return <span className="item-imagem">{url && falhou !== url ? <img src={url} alt="" loading="lazy" onError={() => setFalhou(url)}/> : <Icone aria-hidden="true"/>}</span>;
}
