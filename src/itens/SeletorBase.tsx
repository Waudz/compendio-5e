/** Escolha única da base mundana de um item genérico (+1, +2, +3 e similares), com imagem e números de cada opção. */
import { useState } from 'react';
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

export function SeletorBase({ itemId, valor, onChange, rotulo = 'Base mundana', vazio = 'Escolher…' }: { itemId: string; valor: string; onChange: (base: string) => void; rotulo?: string; vazio?: string }) {
  const [aberto, setAberto] = useState(false);
  if (!basesEscolhiveis(itemId).length) return null;
  return <>
    <button type="button" className="btn-secondary seletor-base" aria-label={rotulo} aria-haspopup="dialog" onClick={e => { e.preventDefault(); setAberto(true); }}>{(valor && srdItem(valor)?.nome) || vazio}</button>
    {aberto && <JanelaDeBase itemId={itemId} valor={valor} onEscolher={onChange} onFechar={() => setAberto(false)}/>}
  </>;
}
