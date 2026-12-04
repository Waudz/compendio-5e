/** Aquisição e entrega de um Documento a partir do inventário: lê-se o conteúdo antes; sem dono, adiciona; com dono, o mestre
 *  transfere (confirmando aqui mesmo) e o jogador não retira de ninguém. Usa as mesmas operações atômicas de posse; a liberação
 *  nunca muda e o exemplar é único. */
import { useMemo, useState } from 'react';
import { itemSchema } from '../catalogue/item-schema';
import { useCampaigns } from '../CampaignsContext';
import { Aviso } from '../Diario';
import { Modal } from '../ui/Modal';
import { avisarSucesso } from '../ui/aviso';
import { avisarRegistros } from '../registrosStore';
import { avisarConhecimento, useCodexApi, useConhecimento, type Documento } from '../compendio/conhecimento';
import { secoesDoItem } from '../compendio/ficha';
import { usePosses } from '../compendio/PosseDaDescoberta';
import { ehDocumento, idDeObjeto, rotuloDoTipo, tipoDaDescoberta } from '../compendio/tiposDescoberta';
import { LeitorDocumento, useDocumentoDoExemplar } from './Leitor';

/** Documentos que podem aparecer na pesquisa de "Adicionar". O jogador recebe do servidor só o que pode ler; ele adiciona os
 *  liberados. Sem a 0029, o mestre ainda os monta pelos registros da campanha. */
export function useDocumentosParaAdicionar(mestre: boolean): Documento[] {
  const { lista } = useDocumentoDoExemplar(), { items } = useConhecimento();
  return useMemo(() => {
    if (lista) return mestre ? lista : lista.filter(d => d.released);
    if (!mestre) return [];
    return items.filter(e => e.category === 'discovery' && ehDocumento(tipoDaDescoberta(e))).map(e => ({
      entryId: e.id, title: e.title, type: tipoDaDescoberta(e)!, content: e.description, definitionId: e.objectDefinitionId, objectId: e.objectInstance,
      imagePath: e.imagePath, coverPath: e.coverPath, coverType: e.coverType, coverItem: e.coverItem, framing: e.framing, released: e.visible, holders: [],
      people: { author: e.fields?.author, recipient: e.fields?.recipient, creator: e.fields?.creator },
    }));
  }, [lista, items, mestre]);
}

export function AquisicaoDeDocumento({ doc, destino, mestre, onFechar }: { doc: Documento; destino: { id: string; nome: string }; mestre: boolean; onFechar: () => void }) {
  const api = useCodexApi(), { active } = useCampaigns(), { items } = useConhecimento();
  const posses = usePosses(mestre ? [doc.entryId] : []);
  const [confirmando, setConfirmando] = useState(false), [ocupado, setOcupado] = useState(false), [erro, setErro] = useState('');
  const [operacao] = useState(() => crypto.randomUUID());
  const jaTem = doc.holders.includes(destino.id);
  const donos = mestre ? posses[doc.entryId] ?? (doc.owner ? [doc.owner] : []) : doc.owner ? [doc.owner] : [];
  const comDono = !jaTem && (donos.length > 0 || doc.holders.length > 0);
  const carregando = mestre && !posses[doc.entryId] && !!doc.definitionId;
  const adicionar = () => {
    if (!api || !active) return;
    if (comDono && !confirmando) { setConfirmando(true); return; }
    setOcupado(true); setErro('');
    const operar = async () => {
      const cid = active.campaign.id;
      if (!mestre) { await api.pegarDocumento!(cid, doc.entryId, destino.id, operacao); return; }
      // registro antigo sem exemplar: cria o objeto antes de entregar, sem levar o conteúdo para a definição
      if (!doc.definitionId) {
        const entry = items.find(e => e.id === doc.entryId)!, novo = idDeObjeto(doc.type), nome = rotuloDoTipo(doc.type);
        const dados = itemSchema.parse({ id: novo, en: nome, nome, categoria: 'equipamento', raridade: 'mundano' });
        await api.saveDefinition!(cid, { kind: 'item', definitionId: novo, version: 0, data: { definition: dados } }, secoesDoItem(dados));
        await api.definirObjeto!(cid, entry.id, entry.version, novo);
      }
      await api.moverObjeto!(cid, doc.entryId, destino.id, null, operacao);
    };
    void operar().then(
      () => { avisarRegistros(); avisarConhecimento(); avisarSucesso(mestre ? `Entregue a ${destino.nome}.` : `Adicionado: ${doc.title}`); onFechar(); },
      e => { setOcupado(false); setConfirmando(false); setErro(e instanceof Error ? e.message : 'Não foi possível adicionar.'); });
  };
  const podeAdicionar = !jaTem && !carregando && (mestre ? !!api?.moverObjeto : !comDono && !!api?.pegarDocumento && !!doc.definitionId);
  return <Modal titulo={doc.title} onFechar={onFechar} ocupado={ocupado} sistema="sistema-dnd" largura={560}
    acoes={<><button type="button" className="btn-secondary" disabled={ocupado} onClick={confirmando ? () => setConfirmando(false) : onFechar}>{confirmando ? 'Voltar' : 'Cancelar'}</button>
      <button type="button" className="btn-primary" disabled={!podeAdicionar || ocupado} onClick={adicionar}>{confirmando ? 'Confirmar transferência' : comDono && mestre ? `Transferir para ${destino.nome}` : 'Adicionar'}</button></>}>
    <p role="status">{jaTem ? `${destino.nome} já está com este documento.` : carregando ? 'Verificando o proprietário…' : comDono ? `Proprietário atual: ${donos.join(', ') || 'outro personagem'}.` : 'Sem proprietário.'}</p>
    {confirmando && <p role="alert" className="notice">Transferir de {donos.join(', ') || 'outro personagem'} para {destino.nome}? O exemplar é único e sai do inventário atual.</p>}
    {!mestre && comDono && <p className="muted">Peça a transferência a quem está com ele.</p>}
    <LeitorDocumento doc={doc}/>
    {erro && <Aviso erro t={erro}/>}
  </Modal>;
}
