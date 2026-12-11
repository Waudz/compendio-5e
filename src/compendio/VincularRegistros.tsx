/** Janela de vinculação: pesquisa, marca vários registros e confirma de uma vez. Só recebe o que a pessoa já pode ver. */
import { useState, type ReactNode } from 'react';
import { normalizar } from '../catalogue/nucleo/busca';
import { Modal } from '../ui/Modal';
import { MarcaDeSelecao, alternarPeloCartao } from '../ui/SelecaoMultipla';

export type RegistroVinculavel = { id: string; titulo: string; tipo: string; imagem: ReactNode };

export function VincularRegistros({ titulo, rotuloConfirmar = titulo, opcoes, onConfirmar, onFechar }: {
  titulo: string; rotuloConfirmar?: string; /** Já sem o que está vinculado: não há como duplicar. */ opcoes: readonly RegistroVinculavel[];
  onConfirmar: (ids: string[]) => void; onFechar: () => void;
}) {
  const [busca, setBusca] = useState(''), [marcados, setMarcados] = useState<string[]>([]);
  const termo = normalizar(busca.trim()), vistos = opcoes.filter(o => !termo || normalizar(`${o.titulo} ${o.tipo}`).includes(termo));
  const alternar = (id: string) => setMarcados(m => m.includes(id) ? m.filter(x => x !== id) : [...m, id]);
  const n = marcados.length;
  return <Modal titulo={titulo} onFechar={onFechar} largura={600} sistema="sistema-dnd" acoes={<>
    <span className="muted vincular-contador" role="status">{n} {n === 1 ? 'selecionado' : 'selecionados'}</span>
    <button type="button" className="btn-secondary" onClick={onFechar}>Cancelar</button>
    <button type="button" className="btn-primary" disabled={!n} onClick={() => onConfirmar(marcados)}>{rotuloConfirmar}</button></>}>
    <input type="search" className="vincular-busca" aria-label="Pesquisar" placeholder="Pesquisar" value={busca} onChange={e => setBusca(e.target.value)}/>
    <ul className="vincular-lista" aria-label="Disponíveis">{vistos.map(o => <li key={o.id} onClick={alternarPeloCartao(() => alternar(o.id))}>
      <MarcaDeSelecao marcado={marcados.includes(o.id)} onAlternar={() => alternar(o.id)} rotulo={o.titulo}/>
      {o.imagem}<span><strong>{o.titulo}</strong><small>{o.tipo}</small></span></li>)}</ul>
    {!vistos.length && <p className="muted" role="status">{opcoes.length ? 'Nenhum resultado.' : 'Nada disponível para vincular.'}</p>}
  </Modal>;
}
