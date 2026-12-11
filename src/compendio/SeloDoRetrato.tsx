/** Olho discreto sobre o retrato, só para o mestre: os jogadores veem esta imagem? (mesma chave "image" do conhecimento). */
import { Eye, EyeOff } from 'lucide-react';
import { useCampaigns } from '../CampaignsContext';
import { useModoJogador } from '../modoJogador';
import { estaRevelada } from './chaves';
import type { Conhecimento } from './conhecimento';

export function SeloDoRetrato({ entry }: { entry: Conhecimento | undefined }) {
  const { active } = useCampaigns(), previa = useModoJogador().ativa;
  // documentos e itens seguem as próprias regras de liberação; aventureiros têm retrato público
  if (!entry || active?.role !== 'mestre' || previa || !['npc', 'location', 'organization', 'monster'].includes(entry.category)) return null;
  // sem imagem nenhuma não há o que ocultar (a ficha de personagem do NPC pode ter o retrato dela)
  if (!entry.imagePath && !entry.imageDefinitionId && !entry.characterSheet) return null;
  const visivel = entry.visible && estaRevelada(entry.revealed ?? [], 'image');
  const texto = visivel ? 'Retrato visível aos jogadores' : 'Retrato oculto dos jogadores';
  return <span className="cd-retrato-olho" role="img" aria-label={texto} title={texto}>{visivel ? <Eye size={13} aria-hidden="true"/> : <EyeOff size={13} aria-hidden="true"/>}</span>;
}
