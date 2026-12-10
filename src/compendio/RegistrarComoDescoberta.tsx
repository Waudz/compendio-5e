/** O estado Conhecido/Desconhecido de um item mágico para os jogadores. */
import { useState } from 'react';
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
  return <p className="cd-nivel"><span>Conhecimento dos jogadores: {conhecido ? 'Conhecido' : 'Desconhecido'}</span>
    <button type="button" className="btn-link" disabled={ocupado} onClick={mudar}>{conhecido ? 'Tornar desconhecido' : 'Tornar conhecido'}</button>
    {erro && <Aviso erro t={erro}/>}</p>;
}
