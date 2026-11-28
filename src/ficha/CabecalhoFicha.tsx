/** Cabeçalho único das fichas de aventureiros, NPCs e monstros: retrato em destaque, identificação ao lado e as ações no canto superior
 *  direito. O conteúdo das abas não repete retrato nem nome; as ações da carta narrativa embutida aparecem aqui pelo encaixe. */
import { createContext, type ReactNode } from "react";

/** Onde a carta embutida numa ficha deve desenhar as próprias ações. Presente = a carta não repete o cabeçalho. */
export const CartaEmbutidaContext = createContext<HTMLElement | null | undefined>(undefined);
export const TAMANHO_RETRATO_FICHA = 144;

export function CabecalhoFicha({ retrato, nome, linhas, acoes, encaixe }: { retrato: ReactNode; nome: string; linhas?: ReactNode; acoes?: ReactNode; encaixe?: (el: HTMLElement | null) => void }) {
  return <div className="ficha-identidade">
    {retrato}
    <div className="ficha-nomes"><h1>{nome}</h1>{linhas}</div>
    <div className="ficha-acoes">{acoes}{encaixe && <span className="ficha-acoes-encaixe" ref={encaixe}/>}</div>
  </div>;
}
