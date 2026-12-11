/** Escolha única da base mundana de um item genérico (+1, +2, +3 e similares), com imagem e números de cada opção. */
import { useState } from 'react';
import { Shield, Sword } from 'lucide-react';
import { raridadeRotulo } from '../catalogue/srd-2014-items';
import { Modal } from '../ui/Modal';
import './entrega.css';
import { srdItem } from '../catalogue/srd-2014-items';
import { rotuloPropriedadeDaArma } from '../ficha/regrasFicha';
import { basesEscolhiveis } from './identificacao';
import { efeitoDoExemplar } from './exemplar';
import { ImagemDoExemplar } from './ImagemDoExemplar';

export function tituloDaEscolha(itemId: string): string {
  const bases = basesEscolhiveis(itemId);
  if (bases.every(b => b.arma)) return 'Escolher arma base';
  if (bases.every(b => b.armadura)) return 'Escolher armadura base';
  return /^ammunition/.test(itemId) ? 'Escolher munição base' : 'Escolher base';
}

export function JanelaDeBase({ itemId, valor, onEscolher, onFechar }: { itemId: string; valor?: string; onEscolher: (base: string) => void; onFechar: () => void }) {
  return <Modal titulo={tituloDaEscolha(itemId)} onFechar={onFechar} largura={600} sistema="sistema-dnd">
    <p className="muted">{srdItem(itemId)?.nome}</p>
    <ul className="escolha-base" aria-label="Bases compatíveis">{basesEscolhiveis(itemId).map(b => <li key={b.id}>
      <button type="button" aria-pressed={valor === b.id} aria-label={b.nome} onClick={() => { onEscolher(b.id); onFechar(); }}>
        <ImagemDoExemplar itemId={b.id}/>
        <span><strong>{b.nome}</strong><small>{[efeitoDoExemplar({ itemId: b.id }), ...(b.arma?.propriedades.map(rotuloPropriedadeDaArma) ?? [])].filter(Boolean).join(' · ')}</small>
          {valor === b.id && <em>Selecionada</em>}</span>
      </button></li>)}</ul>
  </Modal>;
}

/** Prévia e escolha num cartão só: vazio mostra o que falta; escolhido mostra o item resultante e permite trocar. */
export function CartaoDeBase({ itemId, valor, nome, quantidade, detalhe, onChange }: { itemId: string; valor: string; nome: string; quantidade: number; /** Ex.: "Não identificado". */ detalhe?: string; onChange: (base: string) => void }) {
  const [aberto, setAberto] = useState(false);
  const bases = basesEscolhiveis(itemId), Icone = bases.every(b => b.armadura) ? Shield : Sword;
  const def = srdItem(itemId), base = valor ? srdItem(valor) : undefined;
  return <div className="cartao-de-base" role="group" aria-label="Equipamento base">
    {base ? <ImagemDoExemplar itemId={itemId} baseItemId={valor}/> : <span className="cartao-de-base-icone" aria-hidden="true"><Icone size={22}/></span>}
    <span className="cartao-de-base-texto">{base ? <>
      <strong>{nome}</strong>
      <small>{[def && raridadeRotulo(def.raridade), efeitoDoExemplar({ itemId, baseItemId: valor }), `×${quantidade}`, detalhe].filter(Boolean).join(' · ')}</small>
      <small>Equipamento base: {base.nome}</small>
    </> : <><strong>Equipamento base</strong><small>Escolha a arma ou armadura para ver o resultado.</small></>}</span>
    <button type="button" className={base ? 'btn-secondary' : 'btn-primary'} aria-label={base ? 'Trocar equipamento base' : 'Escolher equipamento base'} aria-haspopup="dialog" onClick={() => setAberto(true)}>{base ? 'Trocar' : 'Escolher'}</button>
    {aberto && <JanelaDeBase itemId={itemId} valor={valor} onEscolher={onChange} onFechar={() => setAberto(false)}/>}
  </div>;
}

export function SeletorBase({ itemId, valor, onChange, rotulo = 'Equipamento base', vazio = 'Escolher…' }: { itemId: string; valor: string; onChange: (base: string) => void; rotulo?: string; vazio?: string }) {
  const [aberto, setAberto] = useState(false);
  if (!basesEscolhiveis(itemId).length) return null;
  return <>
    <button type="button" className="btn-secondary seletor-base" aria-label={rotulo} aria-haspopup="dialog" onClick={e => { e.preventDefault(); setAberto(true); }}>{(valor && srdItem(valor)?.nome) || vazio}</button>
    {aberto && <JanelaDeBase itemId={itemId} valor={valor} onEscolher={onChange} onFechar={() => setAberto(false)}/>}
  </>;
}
