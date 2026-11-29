/** "Registrar como descoberta" (catálogo e inventário) e o estado Conhecido/Desconhecido de um item mágico. */
import { useState } from 'react';
import { ExternalLink, ScrollText } from 'lucide-react';
import { useCampaigns } from '../CampaignsContext';
import { Aviso } from '../Diario';
import type { SrdItem } from '../catalogue/item-schema';
import type { TabSpec } from '../workspace';
import { avisarConhecimento, useCodexApi } from './conhecimento';
import { useObjetos } from './dadosDaCampanha';
import { registroSpec } from './navegacao';
import { EditorConhecimento, type InicialDeDescoberta } from './RegistrosCampanha';

export const tipoDoItem = (i: Pick<SrdItem, 'raridade' | 'categoria'>) =>
  i.raridade === 'artifact' ? 'Artefato' : i.raridade !== 'mundano' ? 'Item mágico' : 'Objeto relevante';

function Editor({ inicial, onFechar, onOpenContent }: { inicial: InicialDeDescoberta; onFechar: () => void; onOpenContent: (s: TabSpec) => void }) {
  return <EditorConhecimento entry={null} category="discovery" inicial={inicial} onDone={id => { onFechar(); if (id) onOpenContent(registroSpec(id)); }}/>;
}

/** Pelo catálogo: o objeto é uma cópia da campanha baseada no modelo; o catálogo original não muda. */
export function RegistrarDoCatalogo({ item, onOpenContent }: { item: SrdItem; onOpenContent: (s: TabSpec) => void }) {
  const [aberto, setAberto] = useState(false);
  return <>
    <button type="button" className="btn-secondary" onClick={() => setAberto(true)}><ScrollText size={15} aria-hidden="true"/> Registrar como descoberta</button>
    {aberto && <Editor inicial={{ title: item.nome, tipo: tipoDoItem(item), modelo: item }} onFechar={() => setAberto(false)} onOpenContent={onOpenContent}/>}
  </>;
}

/** Pelo inventário: o exemplar que já existe é marcado (posse, estado e identificação preservados). Se já tiver Descoberta, abre a existente. */
export function RegistrarDoInventario({ holder, instance, objectId, nome, item, onFechar, onOpenContent }: {
  holder: string; instance: string; objectId?: string; nome: string; item?: SrdItem; onFechar: () => void; onOpenContent: (s: TabSpec) => void;
}) {
  const objetos = useObjetos();
  const existente = objectId ? objetos.dados.find(o => o.objectId === objectId) : undefined;
  if (objectId && !objetos.pronto) return null;
  if (existente) return <div className="notice" role="status">Este exemplar já é uma Descoberta.{' '}
    <button type="button" className="btn-link" onClick={() => { onFechar(); onOpenContent(registroSpec(existente.entryId, existente.title)); }}><ExternalLink size={14} aria-hidden="true"/> Abrir {existente.title}</button></div>;
  return <Editor inicial={{ title: nome, tipo: item ? tipoDoItem(item) : 'Objeto relevante', modelo: item, exemplar: { holder, instance } }} onFechar={onFechar} onOpenContent={onOpenContent}/>;
}

export function ConhecimentoDoItem({ id, conhecido, onMudou }: { id: string; conhecido: boolean; onMudou: () => void }) {
  const api = useCodexApi(), { active } = useCampaigns();
  const [ocupado, setOcupado] = useState(false), [erro, setErro] = useState('');
  if (!api?.definirItemConhecido || !active) return null;
  const mudar = () => {
    setOcupado(true); setErro('');
    void api.definirItemConhecido!(active.campaign.id, id, !conhecido).then(() => { setOcupado(false); onMudou(); avisarConhecimento(); },
      e => { setOcupado(false); setErro(e instanceof Error ? e.message : 'Não foi possível salvar.'); });
  };
  return <p className="cd-nivel"><span>Conhecimento dos jogadores: {conhecido ? 'Conhecido' : 'Desconhecido'}</span>
    <button type="button" className="btn-link" disabled={ocupado} onClick={mudar}>{conhecido ? 'Tornar desconhecido' : 'Tornar conhecido'}</button>
    {erro && <Aviso erro t={erro}/>}</p>;
}
