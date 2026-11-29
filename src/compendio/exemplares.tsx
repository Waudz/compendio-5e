/** O que os inventários de personagens e de NPCs compartilham sobre o exemplar de uma Descoberta: qual é, a capa autorizada e
 *  "Adicionar Descoberta" (o mestre leva o exemplar único até aquele inventário, sem criar cópia). */
import { useState, type ReactNode } from 'react';
import { itemDaCampanha } from '../catalogue/campanha';
import { useCampaigns } from '../CampaignsContext';
import { Aviso } from '../Diario';
import { Modal } from '../ui/Modal';
import { avisarRegistros } from '../registrosStore';
import { avisarConhecimento, useCodexApi, useConhecimento, type ObjetoDeDescoberta } from './conhecimento';
import { nomeAparentePadrao, useObjetos } from './dadosDaCampanha';
import { useCapaPadrao } from './imagensDaCampanha';
import { ehObjetoMagico, tipoDaDescoberta } from './tiposDescoberta';
import { usePosses } from './PosseDaDescoberta';
import { ImagemConhecida } from './RegistrosCampanha';

export type Exemplar = { itemId: string; objectId?: string };

export function useExemplares() {
  const objetos = useObjetos(), capas = useCapaPadrao();
  const oculto = (i: Exemplar) => !!itemDaCampanha(i.itemId)?.mascara;
  /** O nome no inventário acompanha o conhecimento: com a Descoberta liberada, o nome autorizado dela; senão, o do objeto físico. */
  const nome = (i: Exemplar): string | undefined => (oculto(i) ? undefined : descobertaDe(i)?.title);
  /** A Descoberta deste exemplar, só quando quem olha pode conhecê-la. */
  const descobertaDe = (i: Exemplar): ObjetoDeDescoberta | undefined =>
    objetos.dados.find(o => (!!i.objectId && o.objectId === i.objectId) || (i.itemId.startsWith('custom-desc-') && o.definitionId === i.itemId));
  /** `undefined`: vale a imagem comum do item; `null`: este exemplar não tem imagem. Item não identificado nunca ganha capa. */
  const imagem = (i: Exemplar, tamanho = 64): ReactNode | null | undefined => {
    const d = descobertaDe(i);
    if (!d || oculto(i)) return undefined;
    const capa = capas.resolver({ ...d, tipo: d.type });
    if (!capa) return null;
    if ('arquivo' in capa) return <span className="item-imagem"><ImagemConhecida path={capa.arquivo} framing={capa.framing} tamanho={tamanho}/></span>;
    return <span className="item-imagem"><img src={'item' in capa ? capa.item : capa.padrao} alt="" loading="lazy"/></span>;
  };
  return { descobertaDe, imagem, oculto, nome, pronto: objetos.pronto };
}

export function AdicionarDescoberta({ holder, destinatario, onFechar }: { holder: string; destinatario: string; onFechar: () => void }) {
  const api = useCodexApi(), { active } = useCampaigns(), { items, loading } = useConhecimento();
  const comObjeto = items.filter(e => e.category === 'discovery' && !!e.objectDefinitionId);
  const posses = usePosses(comObjeto.map(e => e.id));
  const [escolhida, setEscolhida] = useState(''), [escolha, setEscolha] = useState<boolean>(), [aparente, setAparente] = useState('');
  const [ocupado, setOcupado] = useState(false), [erro, setErro] = useState('');
  const [operacao] = useState(() => crypto.randomUUID());
  const entry = comObjeto.find(e => e.id === escolhida), donos = entry ? posses[entry.id] ?? [] : [];
  // com o nome ainda não liberado, a entrega começa sem identificação
  const magico = !!entry && ehObjetoMagico(tipoDaDescoberta(entry));
  const semNome = magico && (escolha ?? !(entry!.visible && entry!.revealed?.includes('name')));
  const adicionar = () => {
    if (!api?.moverObjeto || !active || !entry) return;
    if (donos.length && !window.confirm(`${entry.title} está com ${donos.join(', ')}. Transferir para ${destinatario}?`)) return;
    setOcupado(true); setErro('');
    void api.moverObjeto(active.campaign.id, entry.id, holder, !donos.length && semNome ? { nome: aparente.trim() || nomeAparentePadrao(entry.title) } : null, operacao).then(
      () => { avisarRegistros(); avisarConhecimento(); onFechar(); },
      e => { setOcupado(false); setErro(e instanceof Error ? e.message : 'Não foi possível adicionar.'); });
  };
  return <Modal titulo={`Adicionar Descoberta a ${destinatario}`} onFechar={onFechar} ocupado={ocupado} sistema="sistema-dnd" acoes={<>
    <button type="button" className="btn-secondary" disabled={ocupado} onClick={onFechar}>Cancelar</button>
    <button type="button" className="btn-primary" disabled={!entry || ocupado} onClick={adicionar}>Adicionar</button></>}>
    {loading && <p role="status">Carregando Descobertas…</p>}
    {!loading && !comObjeto.length && <p className="muted">Nenhuma Descoberta física com objeto. Crie uma em Descobertas.</p>}
    <label>Descoberta<select value={escolhida} onChange={e => { setEscolhida(e.target.value); setEscolha(undefined); }}>
      <option value="">Escolher…</option>
      {comObjeto.map(e => <option key={e.id} value={e.id}>{e.title}{posses[e.id]?.length ? ` (com ${posses[e.id].join(', ')})` : ''}</option>)}
    </select></label>
    {entry && !donos.length && magico && <>
      <label className="cd-check"><input type="checkbox" checked={semNome} onChange={e => setEscolha(e.target.checked)}/> Entregar como não identificado</label>
      {semNome && <label>Nome aparente<input value={aparente} maxLength={120} placeholder={nomeAparentePadrao(entry.title)} onChange={e => setAparente(e.target.value)}/></label>}
    </>}
    {donos.length > 0 && <p className="muted">O mesmo exemplar muda de inventário, no estado em que está.</p>}
    <p className="muted">Entregar não revela o conteúdo da Descoberta.</p>
    {erro && <Aviso erro t={erro}/>}
  </Modal>;
}
