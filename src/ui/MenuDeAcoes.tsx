// Menu de reticências compartilhado: as ações de um item num só lugar, sempre na mesma posição.
import { MoreVertical, type LucideIcon } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import { useFecharMenu } from "../useFecharMenu";
import "./ui.css";
import { acaoDeAbas, ehCelular } from "./celular";

export type AcaoDeMenu = { rotulo: string; icone: LucideIcon; acao: () => void; perigo?: boolean; desabilitada?: boolean; motivo?: string; /** Linha divisória antes deste item. */ separa?: boolean };

export function MenuDeAcoes({ rotulo, acoes, titulo }: { rotulo: string; acoes: AcaoDeMenu[]; /** Nome mostrado no alto do menu. */ titulo?: string }) {
  const [aberto, setAberto] = useState(false);
  const menu = useRef<HTMLDivElement | null>(null), gatilho = useRef<HTMLButtonElement>(null);
  useFecharMenu(aberto, menu, gatilho, () => setAberto(false));
  // a lista é fixa: rolar a página ou a janela a reposiciona junto do gatilho em vez de deixá-la solta
  const posicionar = () => {
    const el = menu.current, g = gatilho.current?.getBoundingClientRect();
    if (!el || !g || window.matchMedia?.("(max-width:700px)").matches) return;
    const caixa = el.getBoundingClientRect(), margem = 8;
    el.style.position = "fixed"; el.style.right = "auto"; el.style.bottom = "auto";
    el.style.left = `${Math.max(margem, Math.min(g.right - caixa.width, window.innerWidth - caixa.width - margem))}px`;
    const abaixo = g.bottom + 4;
    el.style.top = `${abaixo + caixa.height <= window.innerHeight - margem ? abaixo : Math.max(margem, g.top - caixa.height - 4)}px`;
  };
  useEffect(() => { if (!aberto) return; window.addEventListener("scroll", posicionar, true); window.addEventListener("resize", posicionar); return () => { window.removeEventListener("scroll", posicionar, true); window.removeEventListener("resize", posicionar); }; }, [aberto]);
  if (ehCelular()) acoes = acoes.filter(a => !acaoDeAbas(a.rotulo));
  if (!acoes.length) return null;
  return <span className="menu-acoes">
    <button ref={gatilho} type="button" className="menu-acoes-gatilho" aria-label={rotulo} title={rotulo} aria-haspopup="menu" aria-expanded={aberto} onClick={() => setAberto(a => !a)}><MoreVertical size={16} aria-hidden="true"/></button>
    {aberto && <div ref={el => {
      menu.current = el;
      if (!el) return;
      // posição fixa em relação ao gatilho: nenhum contêiner com rolagem ou overflow (janelas, cartões, painéis) corta ou cria barras
      posicionar();
    }} className="menu-acoes-lista" role="menu" aria-label={rotulo}>
      {titulo && <p className="menu-acoes-titulo" aria-hidden="true">{titulo}</p>}
      {acoes.map((a, i) => <Fragment key={a.rotulo}>{a.separa && i > 0 && <hr/>}<button type="button" role="menuitem" className={a.perigo ? "perigo" : ""} disabled={a.desabilitada} title={a.desabilitada ? a.motivo : undefined}
        onClick={() => { setAberto(false); a.acao(); }}><a.icone size={14} aria-hidden="true"/> {a.rotulo}</button></Fragment>)}
    </div>}
  </span>;
}
