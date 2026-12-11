// Menu de reticências compartilhado: as ações de um item num só lugar, sempre na mesma posição.
import { MoreVertical, type LucideIcon } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
    const abaixo = g.bottom + 4;
    const esquerda = Math.max(margem, Math.min(g.right - caixa.width, window.innerWidth - caixa.width - margem));
    const topo = abaixo + caixa.height <= window.innerHeight - margem ? abaixo : Math.max(margem, g.top - caixa.height - 4);
    el.style.left = `${esquerda}px`; el.style.top = `${topo}px`;
    // dentro de uma janela deslocada, "fixo" conta a partir dela: compensa a diferença
    const real = el.getBoundingClientRect();
    if (real.width) { el.style.left = `${esquerda * 2 - real.left}px`; el.style.top = `${topo * 2 - real.top}px`; }
  };
  useEffect(() => { if (!aberto) return; window.addEventListener("scroll", posicionar, true); window.addEventListener("resize", posicionar); return () => { window.removeEventListener("scroll", posicionar, true); window.removeEventListener("resize", posicionar); }; }, [aberto]);
  if (ehCelular()) acoes = acoes.filter(a => !acaoDeAbas(a.rotulo));
  if (!acoes.length) return null;
  return <span className="menu-acoes" onClick={e => e.stopPropagation()}>
    <button ref={gatilho} type="button" className="menu-acoes-gatilho" aria-label={rotulo} title={aberto ? undefined : rotulo} aria-haspopup="menu" aria-expanded={aberto} onClick={() => setAberto(a => !a)}><MoreVertical size={16} aria-hidden="true"/></button>
    {/* fora do cartão: um ancestral deslocado ou contido jogava a lista para fora da tela ou para baixo das linhas seguintes */}
    {aberto && createPortal(<div ref={el => {
      menu.current = el;
      if (!el) return;
      // posição fixa em relação ao gatilho: nenhum contêiner com rolagem ou overflow (janelas, cartões, painéis) corta ou cria barras
      posicionar();
    }} className="menu-acoes-lista" role="menu" aria-label={rotulo}>
      {titulo && <p className="menu-acoes-titulo" aria-hidden="true">{titulo}</p>}
      {acoes.map((a, i) => <Fragment key={a.rotulo}>{a.separa && i > 0 && <hr/>}<button type="button" role="menuitem" className={a.perigo ? "perigo" : ""} disabled={a.desabilitada} title={a.desabilitada ? a.motivo : undefined}
        onClick={() => { setAberto(false); a.acao(); }}><a.icone size={14} aria-hidden="true"/> {a.rotulo}</button></Fragment>)}
    </div>, gatilho.current?.closest('dialog, [role="dialog"], .app, .mobile') ?? document.body)}
  </span>;
}
