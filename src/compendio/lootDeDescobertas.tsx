/** Descobertas físicas como loot de encontros: escolher na preparação e distribuir. A distribuição é uma única operação no servidor:
 *  o exemplar sai de onde está previsto, entra no inventário do destinatário e a linha fica coletada e distribuída. */
import { useState } from 'react';
import { useCampaigns } from '../CampaignsContext';
import { Aviso } from '../Diario';
import { avisarRegistros } from '../registrosStore';
import type { ColetaNoEncontro } from '../npc/InventarioNpc';
import { avisarConhecimento, useCodexApi, useConhecimento, type Conhecimento } from './conhecimento';
import { useIdentidades } from './consulta';
import { nomeAparentePadrao } from './dadosDaCampanha';
import { usePosses } from './PosseDaDescoberta';

export function DescobertasParaLoot({ jaIncluidas, onEscolher }: { jaIncluidas: readonly string[]; onEscolher: (d: Conhecimento) => void }) {
  const { items } = useConhecimento();
  const fisicas = items.filter(e => e.category === 'discovery' && !!e.objectDefinitionId);
  const posses = usePosses(fisicas.map(e => e.id));
  if (!fisicas.length) return <p className="muted">Nenhuma Descoberta física com objeto. Crie uma em Descobertas.</p>;
  return <ul className="npc-itens" aria-label="Descobertas disponíveis">{fisicas.map(e => {
    const donos = posses[e.id] ?? [], motivo = jaIncluidas.includes(e.id) ? 'já está nesta lista' : donos.length ? `com ${donos.join(', ')}` : '';
    return <li key={e.id}><span>{e.title}{motivo && <small className="muted"> · {motivo}</small>}</span>
      <button type="button" className="btn-secondary" disabled={!!motivo} aria-label={`Adicionar a Descoberta ${e.title}`} onClick={() => onEscolher(e)}>Adicionar</button></li>;
  })}</ul>;
}

export function DistribuirDescoberta({ entryId, nome, encontroId, linhaId, coleta }: { entryId: string; nome: string; encontroId: string; linhaId: string; coleta?: Omit<ColetaNoEncontro, 'encontroId'> }) {
  const api = useCodexApi(), { active } = useCampaigns(), { items } = useConhecimento(), identidades = useIdentidades();
  const entry = items.find(e => e.id === entryId);
  const [destino, setDestino] = useState(''), [escolha, setEscolha] = useState<boolean>(), [ocupado, setOcupado] = useState(false), [erro, setErro] = useState('');
  // a mesma operação é repetida se a resposta se perder: o servidor não entrega duas vezes
  const [operacao] = useState(() => crypto.randomUUID());
  if (!coleta || !api?.distribuirDescoberta) return <p className="muted">Distribuir uma Descoberta exige os encontros salvos na campanha (modo nuvem) e a atualização 0027.</p>;
  const alvos = [...identidades.items.filter(p => p.situacao !== 'npc').map(p => ({ id: p.id, nome: p.nome })),
    ...items.filter(e => e.category === 'npc').map(e => ({ id: e.id, nome: `${e.title} (NPC)` }))];
  const semNome = escolha ?? !(entry?.visible && entry.revealed?.includes('name'));
  const entregar = async () => {
    if (!active || !destino || !coleta.pronto) return;
    setOcupado(true); setErro('');
    try {
      await api.distribuirDescoberta!(active.campaign.id, { encontroId, linhaId, entryId, destino, mask: semNome ? { nome: nomeAparentePadrao(nome) } : null, operacao, versao: coleta.versao() });
      avisarRegistros(); avisarConhecimento();
    } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível distribuir. Nada foi movido.'); }
    finally { await coleta.reler(); setOcupado(false); }
  };
  return <>
    <select aria-label={`Destinatário de ${nome}`} value={destino} onChange={e => setDestino(e.target.value)}><option value="">Entregar a…</option>{alvos.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}</select>
    <label className="check"><input type="checkbox" checked={semNome} onChange={e => setEscolha(e.target.checked)}/> Não identificado</label>
    <button type="button" className="btn-secondary" disabled={!destino || ocupado || !coleta.pronto} aria-label={`Distribuir ${nome}`} onClick={() => void entregar()}>{ocupado ? 'Entregando…' : 'Distribuir'}</button>
    {!coleta.pronto && <small className="muted" role="status">Aguardando os encontros serem salvos.</small>}
    {erro && <Aviso erro t={erro}/>}
  </>;
}
