// Menu de reticências compartilhado: as ações de um item num só lugar, sempre na mesma posição.
import { MoreVertical, type LucideIcon } from "lucide-react";
import { Fragment, useRef, useState } from "react";
import { MenuFlutuante } from "./MenuFlutuante";
import { useFecharMenu } from "../useFecharMenu";
import "./ui.css";
import { acaoDeAbas, ehCelular } from "./celular";

export type AcaoDeMenu = { rotulo: string; icone: LucideIcon; acao: () => void; perigo?: boolean; desabilitada?: boolean; motivo?: string; /** Linha divisória antes deste item. */ separa?: boolean };

export function MenuDeAcoes({ rotulo, acoes, titulo, texto, icone: Icone }: { rotulo: string; acoes: AcaoDeMenu[]; /** Nome mostrado no alto do menu. */ titulo?: string; /** Gatilho com texto (ex.: "Editar") no lugar das reticências, no estilo dos botões da ficha. */ texto?: string; icone?: LucideIcon }) {
  const [aberto, setAberto] = useState(false);
  const menu = useRef<HTMLDivElement | null>(null), gatilho = useRef<HTMLButtonElement>(null);
  useFecharMenu(aberto, menu, gatilho, () => setAberto(false));
  if (ehCelular()) acoes = acoes.filter(a => !acaoDeAbas(a.rotulo));
  if (!acoes.length) return null;
  return <span className="menu-acoes" onClick={e => e.stopPropagation()}>
    <button ref={gatilho} type="button" className={texto ? "ficha-botao" : "menu-acoes-gatilho"} aria-label={rotulo} title={aberto ? undefined : rotulo} aria-haspopup="menu" aria-expanded={aberto} onClick={() => setAberto(a => !a)}>{texto ? <>{Icone && <Icone size={13} aria-hidden="true"/>} {texto}</> : <MoreVertical size={16} aria-hidden="true"/>}</button>
    {/* fora do cartão: um ancestral deslocado ou contido jogava a lista para fora da tela ou para baixo das linhas seguintes */}
    <MenuFlutuante aberto={aberto} ancora={{ gatilho }} rotulo={rotulo} referencia={menu}>
      {titulo && <p className="menu-acoes-titulo" aria-hidden="true">{titulo}</p>}
      {acoes.map((a, i) => <Fragment key={a.rotulo}>{a.separa && i > 0 && <hr/>}<button type="button" role="menuitem" className={a.perigo ? "perigo" : ""} disabled={a.desabilitada} title={a.desabilitada ? a.motivo : undefined}
        onClick={() => { setAberto(false); a.acao(); }}><a.icone size={14} aria-hidden="true"/> {a.rotulo}</button></Fragment>)}
    </MenuFlutuante>
  </span>;
}
