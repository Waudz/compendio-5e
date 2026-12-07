/** Vínculos entre Descobertas e registros do Diário: a mesma lista vista dos dois lados. O jogador recebe só os pares em que
 *  enxerga os dois; nada é criado no Diário automaticamente e nenhum texto é copiado. */
import { useCallback, useEffect, useState } from 'react';
import { Link2, X } from 'lucide-react';
import { useCampaigns } from '../CampaignsContext';
import { Aviso } from '../Diario';
import { useRegistros } from '../RegistrosContext';
import type { TabSpec } from '../workspace';
import { avisarConhecimento, EVENTO_CODEX, useBancoDoCompendio, useCodexApi, useConhecimento, type VinculoDeDiario } from './conhecimento';
import { ImagemLinha } from './ComponentesCategoria';
import { tipoDaDescoberta } from './tiposDescoberta';
import { registroSpec } from './navegacao';
import './conhecimento.css';

type Lado = { entryId: string; diaryId?: never } | { diaryId: string; entryId?: never };

export function VinculosDoDiario({ entryId, diaryId, onOpenContent }: Lado & { onOpenContent: (s: TabSpec) => void }) {
  const api = useCodexApi(), registros = useRegistros(), { active } = useCampaigns(), banco = useBancoDoCompendio(), conhecimento = useConhecimento();
  const cid = active?.campaign.id, mestre = active?.role === 'mestre' && !!api?.vincularDiario;
  const [versao, setVersao] = useState(0), [adicionando, setAdicionando] = useState(false), [erro, setErro] = useState('');
  const [estado, setEstado] = useState<{ cid: string; pares: VinculoDeDiario[] }>();
  const [diarios, setDiarios] = useState<{ id: string; title: string }[]>([]);
  useEffect(() => { const f = () => setVersao(v => v + 1); window.addEventListener(EVENTO_CODEX, f); return () => window.removeEventListener(EVENTO_CODEX, f); }, []);
  useEffect(() => {
    let vivo = true;
    if (banco && api?.vinculosDeDiario && cid) void api.vinculosDeDiario(cid).then(pares => { if (vivo) setEstado({ cid, pares }); }, () => {});
    return () => { vivo = false; };
  }, [api, banco, cid, versao]);
  const escolherDiario = useCallback(() => {
    setAdicionando(true);
    if (entryId && registros && cid) void registros.list(cid, 'diary').then(r => { if (r.ok) setDiarios(r.data); });
  }, [entryId, registros, cid]);
  if (!banco || !cid || estado?.cid !== cid) return null;
  const pares = estado.pares.filter(p => entryId ? p.entryId === entryId : p.diaryId === diaryId);
  if (!pares.length && !mestre) return null;
  const mudar = (entrada: string, diario: string, ligado: boolean) => {
    setErro(''); setAdicionando(false);
    void api!.vincularDiario!(cid, entrada, diario, ligado).then(avisarConhecimento, e => setErro(e instanceof Error ? e.message : 'Não foi possível salvar o vínculo.'));
  };
  const ligados = new Set(pares.map(p => entryId ? p.diaryId : p.entryId));
  const opcoes = (entryId ? diarios : conhecimento.items.filter(e => e.category === 'discovery' || e.category === 'item').map(e => ({ id: e.id, title: e.title }))).filter(o => !ligados.has(o.id));
  const titulo = entryId ? 'No Diário' : 'Documentos vinculados';
  return <section className="cd-relations vinculos-diario" aria-label={titulo}>
    <h2>{titulo}</h2>
    {erro && <Aviso erro t={erro}/>}
    {pares.length > 0 && <ul>{pares.map(p => {
      const nome = entryId ? p.diaryTitle : p.entryTitle, doc = entryId ? undefined : conhecimento.items.find(e => e.id === p.entryId);
      const abrir = () => onOpenContent(entryId ? { kind: 'documento', ref: p.diaryId, title: p.diaryTitle } : registroSpec(p.entryId, p.entryTitle));
      return <li key={p.entryId + p.diaryId}>
        {doc ? <button type="button" className="cd-relation" aria-label={nome} onClick={abrir}><ImagemLinha row={{ id: doc.id, title: nome, subtitle: '', body: '', category: doc.category, spec: registroSpec(doc.id, nome), entry: doc }} size={40}/><span><strong>{nome}</strong><small>{tipoDaDescoberta(doc)}</small></span></button>
          : <button type="button" className="btn-link" onClick={abrir}>{nome}</button>}
        {mestre && <button type="button" className="vinculos-diario-remover" aria-label={`Remover vínculo com ${nome}`} title="Remover vínculo" onClick={() => mudar(p.entryId, p.diaryId, false)}><X size={14} aria-hidden="true"/></button>}
      </li>;
    })}</ul>}
    {mestre && (adicionando
      ? <label>{entryId ? 'Registro do Diário' : 'Documento'}<select autoFocus defaultValue="" onChange={e => { if (e.target.value) mudar(entryId ?? e.target.value, diaryId ?? e.target.value, true); }}>
          <option value="">{opcoes.length ? 'Escolher…' : 'Nada disponível'}</option>{opcoes.map(o => <option key={o.id} value={o.id}>{o.title}</option>)}</select></label>
      : <button type="button" className="btn-link" onClick={escolherDiario}><Link2 size={13} aria-hidden="true"/> {entryId ? 'Ligar a um registro do Diário' : 'Vincular um documento'}</button>)}
  </section>;
}
