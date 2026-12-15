import { createContext, useContext, useMemo } from "react";
import { useRegistros, useCapa, useFichas } from "./RegistrosContext";
import { useCampaigns } from "./CampaignsContext";
import { fonteAventureirosDoInicio } from "./personagensCampanha";
import { useAuth } from "./AuthContext";
import { useModoJogador } from "./modoJogador";
import { fontePersonagens } from "./perfilPersonagem";
import type { FonteAventureiros } from "./inicio";

/** Fonte compartilhada dos personagens publicados da campanha. Usa a API autenticada de registros; a fonte explícita atende testes e integrações. */
export const AventureirosContext = createContext<FonteAventureiros | null>(null);
export function useAventureiros() {
  const explicita = useContext(AventureirosContext), registros = useRegistros(), capa = useCapa(), { user } = useAuth(), previa = useModoJogador().ativa;
  const eu = previa ? null : user?.id ?? null;   // o personagem de quem está olhando vem primeiro nas listas
  const fichas = useFichas(), souMestre = useCampaigns().active?.role === "mestre";
  // Com a API de fichas, todas as telas leem a MESMA fonte do Início, que respeita o ciclo de vida (NPC, arquivado, aguardando);
  // a fonte simples (sem fichas) trataria toda ficha como ativa.
  return useMemo(() => explicita ?? (registros ? (fichas ? fonteAventureirosDoInicio(registros, capa, previa ? { ...fichas, listar: async () => ({ ok: true as const, data: [] }) } : fichas, eu, souMestre) : fontePersonagens(registros, capa, eu)) : null), [explicita, registros, capa, eu, fichas, previa, souMestre]);
}
