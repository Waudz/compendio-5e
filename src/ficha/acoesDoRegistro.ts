import { createContext } from "react";
import type { ReactNode } from "react";
import type { AcaoDeMenu } from "../ui/MenuDeAcoes";

/** Ações do registro do NPC (editar identidade, estado, posse, ficha, excluir), oferecidas pela página do NPC ao cabeçalho único da ficha.
 *  Presente = o cabeçalho da ficha as mostra em todas as abas e as cartas embutidas não repetem botões próprios. */
export type AcoesDoRegistro = { editar?: () => void; /** Com partes, o Editar vira um menu com a escolha da parte (como na ficha de personagem). */ partesDeEdicao?: AcaoDeMenu[]; menu: AcaoDeMenu[]; /** Nome do menu único; o padrão é o do NPC. */ rotulo?: string; /** Sem edição de retrato (criatura em jogo). */ semRetrato?: boolean; /** Visibilidade para os jogadores, ao lado do Editar (mestre). */ olho?: ReactNode; /** Marca sobre o retrato (mestre). */ marcaDoRetrato?: ReactNode };
export const AcoesDoRegistroContext = createContext<AcoesDoRegistro | null>(null);
/** Ficha de NPC aberta sozinha (por Personagens): só o olho e a marca do retrato, sem mudar o resto do cabeçalho. */
export const MarcasDoNpcContext = createContext<Pick<AcoesDoRegistro, "olho" | "marcaDoRetrato"> | null>(null);
