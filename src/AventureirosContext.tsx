import { createContext, useContext, useMemo } from "react";
import { useRegistros, useCapa } from "./RegistrosContext";
import { useAuth } from "./AuthContext";
import { useModoJogador } from "./modoJogador";
import { fontePersonagens } from "./perfilPersonagem";
import type { FonteAventureiros } from "./inicio";

/** Fonte compartilhada dos personagens publicados da campanha. Usa a API autenticada de registros; a fonte explícita atende testes e integrações. */
export const AventureirosContext = createContext<FonteAventureiros | null>(null);
export function useAventureiros() {
  const explicita = useContext(AventureirosContext), registros = useRegistros(), capa = useCapa(), { user } = useAuth(), previa = useModoJogador().ativa;
  const eu = previa ? null : user?.id ?? null;   // o personagem de quem está olhando vem primeiro nas listas
  return useMemo(() => explicita ?? (registros ? fontePersonagens(registros, capa, eu) : null), [explicita, registros, capa, eu]);
}
