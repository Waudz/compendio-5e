// Seleção de origens para distribuir várias de uma vez, na própria página do encontro.
import { createContext } from "react";
import type { LinhaLoot } from "./loot";

export type SelecaoDeOrigens = { selecionando: boolean; marcadas: ReadonlySet<string>; alternar: (chave: string) => void };
export const OrigensContext = createContext<SelecaoDeOrigens>({ selecionando: false, marcadas: new Set(), alternar: () => {} });
export const chaveDaOrigem = (l: LinhaLoot) => (l.origem.tipo === "criatura" ? `c:${l.origem.criaturaId}` : l.origem.tipo === "recipiente" ? `r:${l.origem.recipienteId}` : "g");
