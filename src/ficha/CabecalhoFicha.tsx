import { useContext } from "react";
import { AcoesDoRegistroContext, MarcasDoNpcContext } from "./acoesDoRegistro";
/** Cabeçalho único das fichas de aventureiros, NPCs e monstros: retrato em destaque, identificação ao lado e as ações no canto superior
 *  direito. O conteúdo das abas não repete retrato nem nome; as ações da carta narrativa embutida aparecem aqui pelo encaixe. */
import { Pencil } from "lucide-react";
import { createContext, type ReactNode } from "react";

/** Onde a carta embutida numa ficha deve desenhar as próprias ações. Presente = a carta não repete o cabeçalho. */
export const CartaEmbutidaContext = createContext<HTMLElement | null | undefined>(undefined);
export const TAMANHO_RETRATO_FICHA = 144;

export function CabecalhoFicha({ retrato, nome, linhas, acoes, encaixe, onEditarRetrato }: { /** Só para quem pode editar (mestre: qualquer um da campanha; jogador: o próprio). Com ou sem imagem, o lápis é o mesmo. */ onEditarRetrato?: () => void; retrato: ReactNode; nome: string; linhas?: ReactNode; acoes?: ReactNode; encaixe?: (el: HTMLElement | null) => void }) {
  const registro = useContext(AcoesDoRegistroContext), doNpc = useContext(MarcasDoNpcContext), doRegistro = registro ?? doNpc, olho = doRegistro?.olho;
  return <div className="ficha-identidade">
    <span className="ficha-retrato-caixa">{retrato}{doRegistro?.marcaDoRetrato}{onEditarRetrato && <button type="button" className="ficha-retrato-editar" aria-label="Alterar retrato" title="Alterar retrato e enquadramento" onClick={onEditarRetrato}><Pencil size={12} aria-hidden="true"/></button>}</span>
    <div className="ficha-nomes"><h1>{nome}</h1>{linhas}</div>
    <div className="ficha-acoes">{olho}{acoes}{encaixe && <span className="ficha-acoes-encaixe" ref={encaixe}/>}</div>
  </div>;
}
