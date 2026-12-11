/** O olho ao lado do Editar, só para o mestre: o que os jogadores enxergam deste registro.
 *  Documento: libera ou retira a liberação com um toque. Demais registros: abre "Gerenciar conhecimento". */
import { lazy, Suspense, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useCampaigns } from '../CampaignsContext';
import { useModoJogador } from '../modoJogador';
import { acaoDeLiberacao } from '../documentos/Liberacao';
import { useCodexApi, type Conhecimento } from './conhecimento';
import { seloDoRegistro } from './niveis';
import { ehRegistroDeDocumento } from './tiposDescoberta';

const Janela = lazy(() => import('./GerenciarConhecimento').then(m => ({ default: m.JanelaDeConhecimento })));

export function BotaoDeVisibilidade({ entry, aoAbrir }: { entry: Conhecimento; /** A página já tem a própria janela de conhecimento. */ aoAbrir?: () => void }) {
  const api = useCodexApi(), { active } = useCampaigns(), previa = useModoJogador().ativa;
  const [aberta, setAberta] = useState(false), [erro, setErro] = useState('');
  if (active?.role !== 'mestre' || previa) return null;
  const selo = seloDoRegistro(entry, entry.category)!, doc = ehRegistroDeDocumento(entry);
  const liberacao = doc ? acaoDeLiberacao(api, active.campaign.id, entry, setErro)[0] : undefined;
  const nome = doc ? liberacao?.rotulo ?? selo.texto : 'Gerenciar conhecimento';
  return <>
    <button type="button" className="ficha-botao" aria-label={nome} title={doc ? `${selo.texto}. ${nome}` : `${selo.texto}. Gerenciar conhecimento`} disabled={doc && !liberacao}
      onClick={liberacao ? liberacao.acao : aoAbrir ?? (() => setAberta(true))}>{selo.visivel ? <Eye size={16} aria-hidden="true"/> : <EyeOff size={16} aria-hidden="true"/>}</button>
    {erro && <p role="alert" className="notice err">{erro}</p>}
    {aberta && <Suspense fallback={null}><Janela id={entry.id} onFechar={() => setAberta(false)} onSalvo={() => {}}/></Suspense>}
  </>;
}
