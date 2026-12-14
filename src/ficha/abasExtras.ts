import { createContext, type ReactNode } from "react";
/** Abas que o contexto acrescenta depois das da ficha (o Comércio de um NPC, por exemplo): a ficha as mostra na MESMA navegação. */
export type AbaExtra = { id: string; rotulo: string; conteudo: ReactNode };
export const AbasExtrasContext = createContext<readonly AbaExtra[]>([]);

export const InventarioExtraContext = createContext<ReactNode>(null);
