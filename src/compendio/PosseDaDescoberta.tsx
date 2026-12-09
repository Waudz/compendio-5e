/** Posse de uma Descoberta física. Ela não é guardada na Descoberta: vem dos inventários que têm o objeto associado, então
 *  transferências, perdas e destruição aparecem sozinhas, e a Descoberta continua existindo. O catálogo global não muda. */
import { useEffect, useMemo, useState } from 'react';
import { confirmarApp } from "../ui/ConfirmarGlobal";
import { useCampaigns } from '../CampaignsContext';
import { Aviso } from '../Diario';
import { useVersaoRegistros } from '../registrosStore';
import { Modal } from '../ui/Modal';
import { avisarConhecimento, useBancoDoCompendio, useCodexApi, type Conhecimento } from './conhecimento';
import { useLinhasCampanha } from './consulta';
import { useDefinicao, useDefinicoes } from './definicoes';
import { EntregarItem, JanelaEntrega } from './EntregarItem';
import { useBancoDeItens } from './dadosDaCampanha';
import { secoesDoItem } from './ficha';
import { tituloAutorizado } from './niveis';
import { SeletorRegistro } from './SeletorRegistro';
import { ehFisico, idDeObjeto, tipoDaDescoberta } from './tiposDescoberta';
import { linhasDoCatalogo } from './Vinculos';
import { itemSchema } from '../catalogue/item-schema';

/** O item de inventário que representa o registro: o próprio item registrado ou o objeto associado à Descoberta. */
export const objetoDe = (e: Pick<Conhecimento, 'category' | 'definitionId' | 'objectDefinitionId'>) => e.category === 'item' ? e.definitionId : e.objectDefinitionId;
export const temPosse = (e: Conhecimento) => e.category === 'item' || (e.category === 'discovery' && ehFisico(tipoDaDescoberta(e)));

/** Quem está com cada registro, conforme o servidor autoriza a quem olha. */
export function usePosses(ids: readonly string[]): Record<string, string[]> {
  const api = useCodexApi(), { active } = useCampaigns(), versao = useVersaoRegistros(), cid = active?.campaign.id;
  const chave = `${cid}:${ids.join()}`;
  const [estado, setEstado] = useState<{ chave: string; posses: Record<string, string[]> }>();
  useEffect(() => {
    let vivo = true;
    if (api && cid && ids.length) void Promise.all(ids.map(id => api.holders(cid, id).then(h => [id, h.map(x => x.title)] as const, () => null)))
      .then(pares => { if (vivo) setEstado({ chave, posses: Object.fromEntries(pares.filter(p => !!p)) }); });
    return () => { vivo = false; };
  }, [api, chave, versao]);
  return estado?.chave === chave ? estado.posses : {};
}

export function JanelaDePosse({ id, onFechar }: { id: string; onFechar: () => void }) {
  const { active } = useCampaigns(), api = useCodexApi(), data = useLinhasCampanha(), banco = useBancoDoCompendio(), { lista } = useDefinicoes();
  const entry = data.items.find(e => e.id === id);
  const objeto = entry ? objetoDe(entry) : undefined;
  const definicao = useDefinicao('item', objeto, entry?.systemId);
  const posses = usePosses(entry && objeto ? [entry.id] : []);
  const [busca, setBusca] = useState(''), [escolhido, setEscolhido] = useState(''), [ocupado, setOcupado] = useState(false), [erro, setErro] = useState('');
  const bancoDeItens = useBancoDeItens(), [entregando, setEntregando] = useState(false);
  const existentes = useMemo(() => entry && !objeto ? linhasDoCatalogo(data.rows, lista) : [], [!!entry, objeto, data.rows, lista]);
  const item = existentes.find(r => r.id === escolhido);
  if (!entry || !active || active.role !== 'mestre') return null;
  const tipo = tipoDaDescoberta(entry)!;
  const gravar = (operacao: () => Promise<unknown>) => {
    setOcupado(true); setErro('');
    void operacao().then(() => { setOcupado(false); setEscolhido(''); avisarConhecimento(); }, e => { setOcupado(false); setErro(e instanceof Error ? e.message : 'Não foi possível salvar.'); avisarConhecimento(); });
  };
  const associar = (definicaoId: string | null) => gravar(() => api!.definirObjeto!(active.campaign.id, entry.id, entry.version, definicaoId));
  // o objeto nasce sem a descrição da Descoberta: o inventário nunca leva o conteúdo ainda não liberado
  const criar = () => gravar(async () => {
    const novo = idDeObjeto(tipo), magico = tipo === 'Item mágico' || tipo === 'Artefato';
    const dados = itemSchema.parse({ id: novo, en: entry.title, nome: entry.title, categoria: magico ? 'magico' : 'equipamento', raridade: tipo === 'Artefato' ? 'artifact' : magico ? 'uncommon' : 'mundano' });
    await api!.saveDefinition!(active.campaign.id, { kind: 'item', definitionId: novo, version: 0, data: { definition: dados } }, secoesDoItem(dados));
    await api!.definirObjeto!(active.campaign.id, entry.id, entry.version, novo);
  });
  const nomeOculto = !(entry.revealed ?? []).includes('name') || !entry.visible;
  const aparente = tituloAutorizado(entry, entry.visible ? entry.revealed ?? [] : []);
  const donos = posses[entry.id];
  return <Modal titulo={`Posse de ${entry.title}`} largura={560} sistema="sistema-dnd" onFechar={onFechar} ocupado={ocupado} acoes={<button type="button" className="btn-secondary" onClick={onFechar}>Fechar</button>}>
    <div className="cd-form codex-editor">
      {erro && <Aviso erro t={erro}/>}
      {objeto ? <>
        <p>Objeto no inventário: <strong>{definicao?.nome ?? 'carregando…'}</strong></p>
        <p role="status">{donos ? (donos.length ? `Com: ${donos.join(', ')}` : 'Ninguém está com este objeto.') : 'Verificando inventários…'}</p>
        {bancoDeItens && api?.moverObjeto && entry.category === 'discovery' ? <>
          <button type="button" className="btn-secondary" onClick={() => setEntregando(true)}>{donos?.length ? 'Entregar a outro' : 'Entregar a um personagem'}</button>
          {entregando && <JanelaEntrega objeto={{ entryId: entry.id }} definitionId={objeto} nome={entry.title} nomeAparente={aparente === 'Descoberta sem nome' ? undefined : aparente} ocultoInicial={nomeOculto} onFechar={() => setEntregando(false)}/>}
        </> : <EntregarItem definitionId={objeto} nome={entry.title} nomeAparente={aparente === 'Descoberta sem nome' ? undefined : aparente} ocultoInicial={nomeOculto}/>}
        <p className="muted">Para transferir ou retirar, use o inventário do personagem: a posse aqui acompanha sozinha.</p>
        {entry.category === 'discovery' && api?.definirObjeto && <button type="button" className="btn-link" disabled={ocupado} onClick={() => { void confirmarApp('Desassociar o objeto? Ele continua nos inventários e a Descoberta é preservada.', { titulo: 'Desassociar objeto', acao: 'Desassociar', perigo: true }).then(ok => { if (ok) associar(null); }); }}>Desassociar o objeto</button>}
      </> : !banco || !api?.definirObjeto ? <p className="muted">A posse de uma Descoberta fica disponível depois da atualização 0026 do banco.</p> : <>
        <p>Esta Descoberta ainda não tem um objeto de inventário.</p>
        {api.saveDefinition && <button type="button" className="btn-primary" disabled={ocupado} onClick={criar}>Criar o objeto desta Descoberta</button>}
        <p className="muted">Ou associe um item que já existe, sem alterar o catálogo:</p>
        <SeletorRegistro rows={existentes} selected={escolhido} onSelect={setEscolhido} query={busca} onQuery={setBusca} loading={data.loading} error={data.error}/>
        <button type="button" className="btn-secondary" disabled={!item || ocupado} onClick={() => associar(item!.entry?.definitionId ?? item!.spec.ref)}>Associar o item escolhido</button>
      </>}
    </div>
  </Modal>;
}
