/** A única decisão de acesso de um Documento: Liberado ou Não liberado. Não muda a posse. */
import { useState } from 'react';
import { useCampaigns } from '../CampaignsContext';
import { Aviso } from '../Diario';
import { avisarConhecimento, useCodexApi } from '../compendio/conhecimento';
import { avisarSucesso } from '../ui/aviso';

export function LiberacaoDoDocumento({ id, liberado }: { id: string; liberado: boolean }) {
  const api = useCodexApi(), { active } = useCampaigns();
  const [ocupado, setOcupado] = useState(false), [erro, setErro] = useState('');
  const mudar = () => {
    if (!api?.liberarDocumento || !active || ocupado) return;
    setOcupado(true); setErro('');
    void api.liberarDocumento(active.campaign.id, id, !liberado).then(
      () => { setOcupado(false); avisarConhecimento(); avisarSucesso(liberado ? 'Documento não liberado.' : 'Documento liberado.'); },
      e => { setOcupado(false); setErro(e instanceof Error ? e.message : 'Não foi possível salvar.'); });
  };
  return <>
    <p className="cd-nivel"><span>{liberado ? 'Liberado' : 'Não liberado'}</span>
      <button type="button" className="btn-link" disabled={ocupado || !api?.liberarDocumento} onClick={mudar}>{liberado ? 'Retirar liberação' : 'Liberar para os jogadores'}</button></p>
    {erro && <Aviso erro t={erro}/>}
  </>;
}
