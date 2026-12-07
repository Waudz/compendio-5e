/** Cartão expansível de habilidade, ataque ou magia: o MESMO da ficha de personagem e do bloco de estatísticas de criaturas. */
import { ChevronDown } from "lucide-react";
import { useState, type ReactNode } from "react";
import { ROTULO_ACAO, type TipoAcao } from "./regrasFicha";

export function LinhaHabilidade({ rotulo, titulo, resumo, acao, favorito = null, selos = [], rodape, controles, ativa, children }: { rotulo: string; titulo: string; resumo?: string; acao: TipoAcao | null; favorito?: ReactNode; selos?: (string | null | undefined)[]; rodape?: ReactNode; /** Contadores e botões usados em combate: visíveis com o cartão recolhido. */ controles?: ReactNode; /** Rótulo do efeito em andamento. */ ativa?: string; children?: ReactNode }) {
  const [aberto, setAberto] = useState(false);
  return <li className={"hab-linha" + (ativa ? " ativa" : "")} aria-label={rotulo}>
    <div className="hab-cabeca">{favorito}
      <button type="button" className="hab-abrir" aria-expanded={aberto} onClick={() => setAberto(a => !a)}>
        <span className="hab-texto"><span className="hab-nome">{titulo}{ativa && <span className="hab-ativa">{ativa}</span>}</span>{resumo && <small>{resumo}</small>}</span>
        <span className="hab-acao">{acao ? ROTULO_ACAO[acao] : ""}</span><ChevronDown size={15} aria-hidden="true" className={aberto ? "virado" : ""}/>
      </button></div>
    {controles && <div className="hab-controles">{controles}</div>}
    <div className="hab-detalhe" hidden={!aberto}>
      {selos.some(Boolean) && <p className="ficha-cartao-selos">{selos.filter(Boolean).map(x => <span key={x} className="ficha-selo">{x}</span>)}</p>}
      {children}
      {rodape && <div className="ficha-cartao-rodape">{rodape}</div>}
    </div>
  </li>;
}
