/** Indicação no cabeçalho da página, só para o mestre: "Só você" quando o registro está oculto.
 *  Mostrar ou ocultar fica no interruptor da edição e no menu ⋮ do registro. */
import { useCampaigns } from '../CampaignsContext';
import { useModoJogador } from '../modoJogador';
import { SoVoce } from '../ui/Visibilidade';
import type { Conhecimento } from './conhecimento';

export function BotaoDeVisibilidade({ entry }: { entry: Conhecimento; /** Mantido por compatibilidade; não há mais botão. */ aoAbrir?: () => void }) {
  const { active } = useCampaigns(), previa = useModoJogador().ativa;
  if (active?.role !== 'mestre' || previa || entry.visible) return null;
  return <SoVoce/>;
}
