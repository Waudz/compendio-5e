import { useEffect, type RefObject } from "react";

/** Barras de abas internas das fichas e janelas. */
const BARRAS = '.ficha-subnav, [role="tablist"]';
const IGNORAR = 'input, textarea, select, [contenteditable="true"], .ProseMirror, [role="slider"], .ini-faixa';

/** Há algo entre o toque e a raiz que rola na horizontal (tabela, faixa de turnos, a própria barra de abas)? */
function rolaDeLado(el: Element | null, raiz: Element) {
  for (; el && el !== raiz; el = el.parentElement) if (el.scrollWidth > el.clientWidth + 4 && /(auto|scroll)/.test(getComputedStyle(el).overflowX)) return true;
  return false;
}
/** Botões da barra de abas que envolve o ponto tocado (a mais próxima: a de uma janela vale mais que a da página). */
function abasDe(el: Element, raiz: Element): HTMLButtonElement[] {
  for (let a: Element | null = el; a; a = a.parentElement) {
    const barra = [...a.querySelectorAll<HTMLElement>(BARRAS)].find(b => b.getClientRects().length);
    if (barra) return [...barra.querySelectorAll<HTMLButtonElement>("button")].filter(b => !b.disabled);
    if (a === raiz) break;
  }
  return [];
}
const ativa = (b: HTMLButtonElement) => b.getAttribute("aria-selected") === "true" || b.getAttribute("aria-pressed") === "true" || b.getAttribute("aria-current") === "page" || b.classList.contains("ativo") || b.classList.contains("selecionado") || b.classList.contains("active");

const reduzido = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const abaixo = (barra: Element) => { const l: HTMLElement[] = []; for (let s = barra.nextElementSibling; s; s = s.nextElementSibling) l.push(s as HTMLElement); return l; };

/** Só o que está abaixo da barra de abas entra de lado; cabeçalho e navegação ficam parados. */
function deslizarConteudo(barra: Element, daDireita: boolean) {
  for (const s of abaixo(barra)) s.animate?.([{ opacity: .35, transform: `translateX(${daDireita ? 22 : -22}px)` }, { opacity: 1, transform: "none" }], { duration: 180, easing: "ease-out" });
}

type Arrasto = { barra: HTMLElement; abas: HTMLButtonElement[]; i: number; linha: HTMLElement; conteudo: HTMLElement[] };
/** Começa a acompanhar o dedo: uma linha própria desliza entre as abas e o conteúdo anda junto. */
function iniciarArrasto(abas: HTMLButtonElement[], i: number): Arrasto | null {
  const barra = abas[i]?.closest<HTMLElement>(BARRAS);
  if (!barra || reduzido()) return null;
  const linha = document.createElement("span");
  linha.className = "abas-indicador"; linha.setAttribute("aria-hidden", "true");
  barra.classList.add("arrastando"); barra.append(linha);
  return { barra, abas, i, linha, conteudo: abaixo(barra) };
}
function moverArrasto({ abas, i, linha, conteudo }: Arrasto, dx: number) {
  const atual = abas[i], vizinha = abas[i + (dx < 0 ? 1 : -1)], largura = window.innerWidth || 360;
  const p = vizinha ? Math.min(1, Math.abs(dx) / (largura * .6)) : 0;
  linha.style.width = `${atual.offsetWidth + ((vizinha?.offsetWidth ?? atual.offsetWidth) - atual.offsetWidth) * p}px`;
  linha.style.transform = `translateX(${atual.offsetLeft + ((vizinha?.offsetLeft ?? atual.offsetLeft) - atual.offsetLeft) * p}px)`;
  const passo = vizinha ? dx * .5 : dx * .12;   // na ponta, resiste
  for (const c of conteudo) { c.style.transition = "none"; c.style.transform = `translateX(${passo}px)`; c.style.opacity = String(1 - Math.min(.5, Math.abs(passo) / largura)); }
}
function encerrarArrasto({ barra, linha, conteudo }: Arrasto, voltar: boolean) {
  barra.classList.remove("arrastando"); linha.remove();
  for (const c of conteudo) {
    c.style.transition = voltar ? "transform .18s ease-out, opacity .18s ease-out" : ""; c.style.transform = ""; c.style.opacity = "";
    if (voltar) window.setTimeout(() => { c.style.transition = ""; }, 200);
  }
}

/** Um gesto horizontal passa para a aba interna vizinha, acompanhando o dedo. As bordas ficam livres para o "voltar" do sistema. */
export function useDeslizarAbas(raiz: RefObject<HTMLElement>) {
  useEffect(() => {
    const el = raiz.current; if (!el) return;
    let inicio: { x: number; y: number; alvo: Element; eixo?: "x" | "y" } | null = null, arrasto: Arrasto | null = null;
    const largar = (voltar: boolean) => { if (arrasto) encerrarArrasto(arrasto, voltar); arrasto = null; };
    const comecar = (e: TouchEvent) => {
      largar(true);
      const t = e.touches[0], alvo = e.target as Element;
      inicio = e.touches.length === 1 && t.clientX > 24 && t.clientX < window.innerWidth - 24 && !alvo.closest(IGNORAR) && !rolaDeLado(alvo, el) ? { x: t.clientX, y: t.clientY, alvo } : null;
    };
    const mover = (e: TouchEvent) => {
      const de = inicio, t = e.touches[0]; if (!de || !t) return;
      const dx = t.clientX - de.x, dy = t.clientY - de.y;
      if (!de.eixo) {
        if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
        de.eixo = Math.abs(dx) > Math.abs(dy) * 1.5 ? "x" : "y";
        // a ficha tem o próprio gesto: aqui só se arrasta onde este é o dono
        if (de.eixo === "x" && !de.alvo.closest(".ficha-jogo")) { const abas = abasDe(de.alvo, el), i = abas.findIndex(ativa); arrasto = i >= 0 ? iniciarArrasto(abas, i) : null; }
      }
      if (arrasto) moverArrasto(arrasto, dx);
    };
    const terminar = (e: TouchEvent) => {
      const de = inicio; inicio = null; const t = e.changedTouches[0]; if (!de || !t) return largar(true);
      const dx = t.clientX - de.x, dy = t.clientY - de.y;
      if (de.eixo === "y" || Math.abs(dx) < 70 || (!arrasto && Math.abs(dx) < Math.abs(dy) * 2) || de.alvo.closest(".ficha-jogo")) return largar(true);
      const abas = abasDe(de.alvo, el), i = abas.findIndex(ativa);
      const vizinha = i >= 0 ? abas[i + (dx < 0 ? 1 : -1)] : undefined;
      if (!vizinha) return largar(true);
      largar(false);
      const barra = vizinha.closest(BARRAS);
      vizinha.click();
      if (barra && !reduzido()) requestAnimationFrame(() => deslizarConteudo(barra, dx < 0));
    };
    const cancelar = () => { inicio = null; largar(true); };
    el.addEventListener("touchstart", comecar, { passive: true });
    el.addEventListener("touchmove", mover, { passive: true });
    el.addEventListener("touchend", terminar, { passive: true });
    el.addEventListener("touchcancel", cancelar, { passive: true });
    return () => { largar(false); el.removeEventListener("touchstart", comecar); el.removeEventListener("touchmove", mover); el.removeEventListener("touchend", terminar); el.removeEventListener("touchcancel", cancelar); };
  }, [raiz]);
}
