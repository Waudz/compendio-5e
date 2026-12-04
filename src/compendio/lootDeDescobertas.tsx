/** Loot dos encontros, o mesmo na página do encontro e na Iniciativa: escolher Descobertas na preparação e entregar ao inventário.
 *  A entrega é uma única operação no servidor (Descobertas, itens e moedas): o destinatário recebe e a linha fica coletada e distribuída. */
import { apresentacaoNaoIdentificada, baseDoItem, mascaraDe, precisaDeBase, somenteBase } from '../itens/identificacao';
import { SeletorBase } from '../itens/SeletorBase';
import { useItensAbertos } from './dadosDaCampanha';
import { useRef, useState } from 'react';
import { useCampaigns } from '../CampaignsContext';
import { Aviso } from '../Diario';
import { avisarRegistros } from '../registrosStore';
import { srdItem } from '../catalogue/srd-2014-items';
import type { LinhaLoot } from '../loot';
import type { ColetaNoEncontro } from '../npc/InventarioNpc';
import { avisarConhecimento, useCodexApi, useConhecimento, type Conhecimento, type Mascara } from './conhecimento';
import { useIdentidades } from './consulta';
import { ehMagico, nomeAparentePadrao, useBancoDeItens } from './dadosDaCampanha';
import { usePosses } from './PosseDaDescoberta';
import { ehObjetoMagico, tipoDaDescoberta } from './tiposDescoberta';

export type ColetaDoEncontro = Omit<ColetaNoEncontro, 'encontroId'>;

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

/** A entrega de verdade existe com os encontros salvos na campanha e a 0027; sem isso, vale só o registro manual. */
export function useEntregaDeLoot(coleta: ColetaDoEncontro | undefined): boolean {
  const api = useCodexApi(), banco = useBancoDeItens();
  return !!coleta && banco && !!api?.distribuirLoot;
}

export function DistribuirLoot({ linha, nome, quantidade, encontroId, coleta }: { linha: LinhaLoot; nome: string; /** Quantidade escolhida nesta entrega. */ quantidade: number; encontroId: string; coleta: ColetaDoEncontro }) {
  const api = useCodexApi(), { active } = useCampaigns(), { items } = useConhecimento(), identidades = useIdentidades();
  const entry = linha.descobertaId ? items.find(e => e.id === linha.descobertaId) : undefined;
  const item = !linha.descobertaId && linha.itemId ? srdItem(linha.itemId) : undefined;
  // identificação é coisa de item mágico: documentos, objetos comuns e moedas nunca a pedem
  const magico = entry ? ehObjetoMagico(tipoDaDescoberta(entry)) : !!item && ehMagico(item);
  const [destino, setDestino] = useState(''), [escolha, setEscolha] = useState<boolean>(), [ocupado, setOcupado] = useState(false), [erro, setErro] = useState('');
  // a mesma operação é repetida enquanto a mesma entrega não tiver resposta: o servidor não entrega duas vezes
  const pendentes = useRef(new Map<string, string>());
  const alvos = [...identidades.items.filter(p => p.situacao !== 'npc').map(p => ({ id: p.id, nome: p.nome })),
    ...items.filter(e => e.category === 'npc').map(e => ({ id: e.id, nome: `${e.title} (NPC)` }))];
  const semNome = magico && (escolha ?? !(entry?.visible && entry.revealed?.includes('name')));
  const abertos = useItensAbertos(), [escolhida, setBase] = useState('');
  const doCatalogo = !!item && !!linha.itemId && !!apresentacaoNaoIdentificada(linha.itemId);
  // definida na preparação do encontro, a base não é pedida de novo
  const preparada = doCatalogo ? baseDoItem(linha.itemId!, linha.baseItemId) : undefined, base = preparada ?? escolhida;
  const faltaBase = doCatalogo && precisaDeBase(linha.itemId!, base);
  const q = linha.descobertaId ? 1 : quantidade, cabe = Number.isInteger(q) && q >= 1 && q <= linha.quantidade - linha.distribuida && (!semNome || q <= 20);
  const entregar = async () => {
    if (!active || !destino || !cabe || faltaBase || !coleta.pronto || !api?.distribuirLoot) return;
    setOcupado(true); setErro('');
    const chave = `${linha.id}:${destino}:${q}:${linha.distribuida}`;
    const operacao = pendentes.current.get(chave) ?? crypto.randomUUID();
    pendentes.current.set(chave, operacao);
    const mask: Mascara | null = doCatalogo
      ? (semNome ? mascaraDe(linha.itemId!, { base, comImagem: abertos }) : abertos ? somenteBase(linha.itemId!, base) : null)
      : semNome ? { nome: nomeAparentePadrao(item?.nome ?? nome), ...(item?.peso != null ? { peso: item.peso } : {}) } : null;
    try {
      await api.distribuirLoot(active.campaign.id, { encontroId, linhaId: linha.id, destino, quantidade: q, mask, operacao, versao: coleta.versao() });
      pendentes.current.delete(chave); avisarRegistros(); avisarConhecimento();
    } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível distribuir. Nada foi movido.'); }
    finally { await coleta.reler(); setOcupado(false); }
  };
  return <>
    <select aria-label={`Destinatário de ${nome}`} value={destino} onChange={e => setDestino(e.target.value)}><option value="">Entregar a…</option>{alvos.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}</select>
    {doCatalogo && !preparada && <SeletorBase itemId={linha.itemId!} valor={escolhida} onChange={setBase} rotulo={`Base de ${nome}`} vazio="Base…"/>}
    {magico && <label className="check"><input type="checkbox" checked={semNome} onChange={e => setEscolha(e.target.checked)}/> Não identificado</label>}
    <button type="button" className="btn-secondary" disabled={!destino || !cabe || faltaBase || ocupado || !coleta.pronto} aria-label={`Distribuir ${nome}`} onClick={() => void entregar()}>{ocupado ? 'Entregando…' : 'Distribuir'}</button>
    {!coleta.pronto && <small className="muted" role="status">Aguardando os encontros serem salvos.</small>}
    {erro && <Aviso erro t={erro}/>}
  </>;
}
