/** Vínculos entre Descobertas e registros do Diário: a mesma lista vista dos dois lados. O jogador recebe só os pares em que
 *  enxerga os dois; nada é criado no Diário automaticamente e nenhum texto é copiado. */
import { useEffect, useState } from 'react';
import { Link2, NotebookPen, Plus, Unlink } from 'lucide-react';
import { MenuDeAcoes } from '../ui/MenuDeAcoes';
import { VincularRegistros } from './VincularRegistros';
import { useCampaigns } from '../CampaignsContext';
import { Aviso } from '../Diario';
import { useRegistros } from '../RegistrosContext';
import type { TabSpec } from '../workspace';
import { avisarConhecimento, EVENTO_CODEX, useBancoDoCompendio, useCodexApi, useConhecimento, type VinculoDeDiario } from './conhecimento';
import { ImagemLinha } from './ComponentesCategoria';
import { rotuloDoTipo, tipoDaDescoberta } from './tiposDescoberta';
import { registroSpec } from './navegacao';
import './conhecimento.css';

type Lado = { entryId: string; diaryId?: never } | { diaryId: string; entryId?: never };

export function VinculosDoDiario({ entryId, diaryId, onOpenContent, vinculando, onVinculando }: Lado & {
  onOpenContent: (s: TabSpec) => void; /** Janela de vinculação aberta por fora (menu da entrada). */ vinculando?: boolean; onVinculando?: (aberta: boolean) => void;
}) {
  const api = useCodexApi(), registros = useRegistros(), { active } = useCampaigns(), banco = useBancoDoCompendio(), conhecimento = useConhecimento();
  const cid = active?.campaign.id, mestre = active?.role === 'mestre' && !!api?.vincularDiario;
  const [versao, setVersao] = useState(0), [interna, setInterna] = useState(false), [erro, setErro] = useState('');
  const [estado, setEstado] = useState<{ cid: string; pares: VinculoDeDiario[] }>();
  const [diarios, setDiarios] = useState<{ id: string; title: string }[]>([]);
  const aberta = mestre && (vinculando ?? interna), definirAberta = onVinculando ?? setInterna;
  useEffect(() => { const f = () => setVersao(v => v + 1); window.addEventListener(EVENTO_CODEX, f); return () => window.removeEventListener(EVENTO_CODEX, f); }, []);
  useEffect(() => {
    let vivo = true;
    if (banco && api?.vinculosDeDiario && cid) void api.vinculosDeDiario(cid).then(pares => { if (vivo) setEstado({ cid, pares }); }, () => {});
    return () => { vivo = false; };
  }, [api, banco, cid, versao]);
  useEffect(() => {
    let vivo = true;
    if (aberta && entryId && registros && cid) void registros.list(cid, 'diary').then(r => { if (vivo && r.ok) setDiarios(r.data); });
    return () => { vivo = false; };
  }, [aberta, entryId, registros, cid]);
  if (!banco || !cid || estado?.cid !== cid) return null;
  const pares = estado.pares.filter(p => entryId ? p.entryId === entryId : p.diaryId === diaryId);
  const gravar = async (lista: [string, string][], ligado: boolean) => {
    setErro('');
    try { for (const [entrada, diario] of lista) await api!.vincularDiario!(cid, entrada, diario, ligado); }
    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível salvar o vínculo.'); }
    finally { avisarConhecimento(); }
  };
  const ligados = new Set(pares.map(p => entryId ? p.diaryId : p.entryId));
  const linha = (id: string) => conhecimento.items.find(e => e.id === id);
  const imagem = (id: string, nome: string) => { const doc = linha(id); return doc
    ? <ImagemLinha row={{ id, title: nome, subtitle: '', body: '', category: doc.category, spec: registroSpec(id, nome), entry: doc }} size={40}/> : <NotebookPen size={20} aria-hidden="true"/>; };
  const tipo = (id: string) => { const doc = linha(id); const t = doc && tipoDaDescoberta(doc); return t ? rotuloDoTipo(t) : 'Documento'; };
  const opcoes = !aberta ? [] : (entryId ? diarios.map(d => ({ id: d.id, titulo: d.title, tipo: 'Diário' }))
    : conhecimento.items.filter(e => e.category === 'discovery' || e.category === 'item').map(e => ({ id: e.id, titulo: e.title, tipo: tipo(e.id) })))
    .filter(o => !ligados.has(o.id)).map(o => ({ ...o, imagem: imagem(o.id, o.titulo) }));
  const janela = aberta && <VincularRegistros titulo={entryId ? 'Vincular ao Diário' : 'Vincular documentos'} opcoes={opcoes} onFechar={() => definirAberta(false)}
    onConfirmar={ids => { definirAberta(false); void gravar(ids.map(id => [entryId ?? id, diaryId ?? id]), true); }}/>;
  // numa entrada do Diário a seção só existe quando há documentos; no documento, o mestre sempre pode ligar a um registro
  if (!pares.length && !erro && !(entryId && mestre)) return janela || null;
  const titulo = entryId ? 'No Diário' : 'Documentos vinculados';
  return <section className="cd-relations vinculos-diario" aria-label={titulo}>
    <div className="vinculos-cabeca"><h2>{titulo}</h2>
      {mestre && <button type="button" className="btn-link" aria-label={entryId ? 'Ligar a um registro do Diário' : 'Vincular documentos'} onClick={() => definirAberta(true)}>{entryId ? <><Link2 size={13} aria-hidden="true"/> Ligar a um registro</> : <Plus size={16} aria-hidden="true"/>}</button>}</div>
    {erro && <Aviso erro t={erro}/>}
    {pares.length > 0 && <ul>{pares.map(p => {
      const nome = entryId ? p.diaryTitle : p.entryTitle, outro = entryId ? p.diaryId : p.entryId;
      const abrir = () => onOpenContent(entryId ? { kind: 'documento', ref: p.diaryId, title: p.diaryTitle } : registroSpec(p.entryId, p.entryTitle));
      return <li key={p.entryId + p.diaryId}>
        <button type="button" className="cd-relation" aria-label={nome} onClick={abrir}>{imagem(outro, nome)}<span><strong>{nome}</strong><small>{entryId ? 'Diário' : tipo(outro)}</small></span></button>
        {mestre && <MenuDeAcoes rotulo={`Ações de ${nome}`} acoes={[{ rotulo: 'Desvincular', icone: Unlink, acao: () => void gravar([[p.entryId, p.diaryId]], false) }]}/>}
      </li>;
    })}</ul>}
    {janela}
  </section>;
}
