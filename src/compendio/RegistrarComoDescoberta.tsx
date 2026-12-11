/** O estado Conhecido/Desconhecido de um item mágico para os jogadores. */
import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useCampaigns } from '../CampaignsContext';
import { Aviso } from '../Diario';
import { avisarConhecimento, useCodexApi } from './conhecimento';

export function ConhecimentoDoItem({ id, conhecido, onMudou }: { id: string; conhecido: boolean; onMudou: () => void }) {
  const api = useCodexApi(), { active } = useCampaigns();
  const [ocupado, setOcupado] = useState(false), [erro, setErro] = useState('');
  if (!api?.definirItemConhecido || !active) return null;
  const mudar = () => {
    setOcupado(true); setErro('');
    void api.definirItemConhecido!(active.campaign.id, id, !conhecido).then(() => { setOcupado(false); onMudou(); avisarConhecimento(); },
      e => { setOcupado(false); setErro(e instanceof Error ? e.message : 'Não foi possível salvar.'); });
  };
  const acao = conhecido ? 'Tornar desconhecido' : 'Tornar conhecido', estado = conhecido ? 'Conhecido pelos jogadores' : 'Desconhecido pelos jogadores';
  return <><button type="button" className="ficha-botao" aria-label={acao} title={`${estado}. ${acao}`} disabled={ocupado} onClick={mudar}>{conhecido ? <Eye size={16} aria-hidden="true"/> : <EyeOff size={16} aria-hidden="true"/>}</button>
    {erro && <Aviso erro t={erro}/>}</>;
}
