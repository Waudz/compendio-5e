// Menu de botão direito compartilhado: mesmas ações e aparência do menu de reticências, aberto no ponto do clique e mantido na viewport.
import { Fragment, useRef, useState, type MouseEvent } from "react";
import { useFecharMenu } from "../useFecharMenu";
import type { AcaoDeMenu } from "./MenuDeAcoes";
import { MenuFlutuante } from "./MenuFlutuante";
import "./ui.css";

export function useMenuDeContexto() {
  const [ponto, setPonto] = useState<{ x: number; y: number } | null>(null);
  return { ponto, abrir: (e: MouseEvent) => { e.preventDefault(); e.stopPropagation(); setPonto({ x: e.clientX, y: e.clientY }); }, fechar: () => setPonto(null) };
}

export function MenuDeContexto({ ponto, acoes, rotulo, aoFechar }: { ponto: { x: number; y: number } | null; acoes: AcaoDeMenu[]; rotulo: string; aoFechar: () => void }) {
  const menu = useRef<HTMLDivElement | null>(null), gatilho = useRef<HTMLElement | null>(null);
  useFecharMenu(!!ponto, menu, gatilho, aoFechar);
  if (!ponto || !acoes.length) return null;
  return <MenuFlutuante aberto ancora={ponto} rotulo={rotulo} referencia={menu}>
    {acoes.map((a, i) => <Fragment key={a.rotulo}>{a.separa && i > 0 && <hr/>}<button type="button" role="menuitem" className={a.perigo ? "perigo" : ""} disabled={a.desabilitada} title={a.desabilitada ? a.motivo : undefined}
      onClick={() => { aoFechar(); a.acao(); }}><a.icone size={14} aria-hidden="true"/> {a.rotulo}</button></Fragment>)}
  </MenuFlutuante>;
}
