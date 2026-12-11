import { createContext } from "react";
import type { ReactNode } from "react";
import type { AcaoDeMenu } from "../ui/MenuDeAcoes";

/** Ações do registro do NPC (editar identidade, estado, posse, ficha, excluir), oferecidas pela página do NPC ao cabeçalho único da ficha.
 *  Presente = o cabeçalho da ficha as mostra em todas as abas e as cartas embutidas não repetem botões próprios. */
export type AcoesDoRegistro = { editar?: () => void; menu: AcaoDeMenu[]; /** Nome do menu único; o padrão é o do NPC. */ rotulo?: string; /** Sem edição de retrato (criatura em jogo). */ semRetrato?: boolean; /** Visibilidade para os jogadores, ao lado do Editar (mestre). */ olho?: ReactNode; /** Marca sobre o retrato (mestre). */ marcaDoRetrato?: ReactNode };
export const AcoesDoRegistroContext = createContext<AcoesDoRegistro | null>(null);
