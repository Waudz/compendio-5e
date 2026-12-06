/** Loot dos encontros, o mesmo na página do encontro e na Iniciativa: escolher Descobertas na preparação e entregar ao inventário.
 *  A entrega é uma única operação no servidor (Descobertas, itens e moedas): o destinatário recebe e a linha fica coletada e distribuída. */
import { nomeDoRegistro } from '../rules/nome-exibicao';
import { apresentacaoNaoIdentificada, baseDoItem, mascaraDe, precisaDeBase, somenteBase } from '../itens/identificacao';
import { SeletorBase } from '../itens/SeletorBase';
import { EscolherImagemDoExemplar } from '../itens/GaleriaDoItem';
import { AtributosReais, Identificacao, PersonalizarAparencia, PreviaDoDestinatario, useAparencia } from '../itens/Entrega';
import { DESCRICAO_NAO_IDENTIFICADO, nomeIdentificado, nomeNaoIdentificado } from '../itens/identificacao';
import { useItensAbertos } from './dadosDaCampanha';
import { useRef, useState } from 'react';
import { useCampaigns } from '../CampaignsContext';
import { Aviso } from '../Diario';
import { avisarSucesso } from '../ui/aviso';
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
  if (!fisicas.length) return <p className="muted">Nenhum documento com exemplar. Crie um em Documentos.</p>;
  return <ul className="npc-itens" aria-label="Documentos disponíveis">{fisicas.map(e => {
    const donos = posses[e.id] ?? [], motivo = jaIncluidas.includes(e.id) ? 'já está nesta lista' : donos.length ? `com ${donos.join(', ')}` : '';
    return <li key={e.id}><span>{e.title}{motivo && <small className="muted"> · {motivo}</small>}</span>
      <button type="button" className="btn-secondary" disabled={!!motivo} aria-label={`Adicionar o documento ${e.title}`} onClick={() => onEscolher(e)}>Adicionar</button></li>;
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
    ...items.filter(e => e.category === 'npc').map(e => ({ id: e.id, nome: `${nomeDoRegistro(e)} (NPC)` }))];
  const semNome = magico && (escolha ?? !(entry?.visible && entry.revealed?.includes('name')));
  const abertos = useItensAbertos(), [escolhida, setBase] = useState(''), [aparencia, setAparencia] = useAparencia(), [imagemId, setImagemId] = useState<string>();
  const doCatalogo = !!item && !!linha.itemId && !!apresentacaoNaoIdentificada(linha.itemId);
  // definida na preparação do encontro, a base não é pedida de novo
  const preparada = doCatalogo ? baseDoItem(linha.itemId!, linha.baseItemId) : undefined, base = preparada ?? escolhida;
  const faltaBase = doCatalogo && precisaDeBase(linha.itemId!, base);
  const padrao = { nome: doCatalogo ? nomeNaoIdentificado(linha.itemId!, base) : nomeAparentePadrao(item?.nome ?? nome), descricao: doCatalogo ? DESCRICAO_NAO_IDENTIFICADO : '' };
  const aparente = aparencia.nome?.trim() || padrao.nome, descricao = aparencia.descricao ?? padrao.descricao;
  const q = linha.descobertaId ? 1 : quantidade, cabe = Number.isInteger(q) && q >= 1 && q <= linha.quantidade - linha.distribuida && (!semNome || q <= 20);
  const entregar = async () => {
    if (!active || !destino || !cabe || faltaBase || !coleta.pronto || !api?.distribuirLoot) return;
    setOcupado(true); setErro('');
    const chave = `${linha.id}:${destino}:${q}:${linha.distribuida}`;
    const operacao = pendentes.current.get(chave) ?? crypto.randomUUID();
    pendentes.current.set(chave, operacao);
    const mask: Mascara | null = doCatalogo
      ? (semNome ? mascaraDe(linha.itemId!, { base, nome: aparente, descricao, comImagem: abertos }) : abertos ? somenteBase(linha.itemId!, base) : null)
      : semNome ? { nome: aparente, ...(descricao.trim() ? { descricao: descricao.trim() } : {}), ...(item?.peso != null ? { peso: item.peso } : {}) } : null;
    const envio: Mascara | null = imagemId && !linha.descobertaId ? { ...(mask ?? { nome: '', identificado: true }), imageId: imagemId } : mask;
    try {
      await api.distribuirLoot(active.campaign.id, { encontroId, linhaId: linha.id, destino, quantidade: q, mask: envio, operacao, versao: coleta.versao() });
      pendentes.current.delete(chave); avisarRegistros(); avisarConhecimento(); avisarSucesso(`${nome} entregue a ${alvos.find(a => a.id === destino)?.nome ?? 'o destinatário'}.`);
    } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível distribuir. Nada foi movido.'); }
    finally { await coleta.reler(); setOcupado(false); }
  };
  return <>
    <select aria-label={`Destinatário de ${nome}`} value={destino} onChange={e => setDestino(e.target.value)}><option value="">Entregar a…</option>{alvos.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}</select>
    {doCatalogo && !preparada && <SeletorBase itemId={linha.itemId!} valor={escolhida} onChange={setBase} rotulo={`Base de ${nome}`} vazio="Base…"/>}
    {magico && <Identificacao oculto={semNome} onChange={setEscolha} nome={nome}/>}
    <button type="button" className="btn-secondary" disabled={!destino || !cabe || faltaBase || ocupado || !coleta.pronto} aria-label={`Distribuir ${nome}`} onClick={() => void entregar()}>{ocupado ? 'Entregando…' : 'Distribuir'}</button>
    {item && linha.itemId && <div className="entrega-loot">
      <PreviaDoDestinatario itemId={linha.itemId} baseItemId={base || undefined} nome={semNome ? aparente : nomeIdentificado(linha.itemId, base || undefined) ?? nome} quantidade={q > 0 ? q : 1} oculto={semNome} comImagem={abertos}/>
      {semNome && <PersonalizarAparencia padrao={padrao} valor={aparencia} onChange={setAparencia}/>}
      {!linha.descobertaId && <EscolherImagemDoExemplar galeria={semNome ? base || 'aparencia-generica' : linha.itemId} nome={semNome ? aparente : nome} valor={imagemId} onChange={setImagemId}/>}
      <AtributosReais itemId={linha.itemId} baseItemId={base || undefined}/>
    </div>}
    {!coleta.pronto && <small className="muted" role="status">Aguardando os encontros serem salvos.</small>}
    {erro && <Aviso erro t={erro}/>}
  </>;
}
