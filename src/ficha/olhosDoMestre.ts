import { createContext, useContext } from "react";

/** Quando o mestre edita a ficha de um personagem que virou NPC, cada campo tem um olho que grava direto a lista liberada aos jogadores. */
export type OlhosDoMestre = { liberadas: readonly string[]; trocar: (chave: string) => void; /** Controles a mais da identidade do personagem-NPC (aparece ou não, estado, exibição). */ extras?: import("react").ReactNode };
export const OlhosDoMestreContext = createContext<OlhosDoMestre | null>(null);
export const useOlhosDoMestre = () => useContext(OlhosDoMestreContext);
