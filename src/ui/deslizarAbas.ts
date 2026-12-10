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

/** Só o que está abaixo da barra de abas entra de lado; cabeçalho e navegação ficam parados. */
function deslizarConteudo(barra: Element, daDireita: boolean) {
  for (let s = barra.nextElementSibling; s; s = s.nextElementSibling) (s as HTMLElement).animate?.([{ opacity: .35, transform: `translateX(${daDireita ? 22 : -22}px)` }, { opacity: 1, transform: "none" }], { duration: 180, easing: "ease-out" });
}

/** Um gesto horizontal passa para a aba interna vizinha. As bordas ficam livres para o "voltar" do sistema. */
export function useDeslizarAbas(raiz: RefObject<HTMLElement>) {
  useEffect(() => {
    const el = raiz.current; if (!el) return;
    let inicio: { x: number; y: number; alvo: Element } | null = null;
    const comecar = (e: TouchEvent) => {
      const t = e.touches[0], alvo = e.target as Element;
      inicio = e.touches.length === 1 && t.clientX > 24 && t.clientX < window.innerWidth - 24 && !alvo.closest(IGNORAR) && !rolaDeLado(alvo, el) ? { x: t.clientX, y: t.clientY, alvo } : null;
    };
    const terminar = (e: TouchEvent) => {
      const de = inicio; inicio = null; const t = e.changedTouches[0]; if (!de || !t) return;
      const dx = t.clientX - de.x, dy = t.clientY - de.y;
      if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 2) return;
      const abas = abasDe(de.alvo, el), i = abas.findIndex(ativa);
      const vizinha = i >= 0 ? abas[i + (dx < 0 ? 1 : -1)] : undefined;
      if (!vizinha) return;
      const barra = vizinha.closest(BARRAS);
      vizinha.click();
      if (barra && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) requestAnimationFrame(() => deslizarConteudo(barra, dx < 0));
    };
    el.addEventListener("touchstart", comecar, { passive: true });
    el.addEventListener("touchend", terminar, { passive: true });
    return () => { el.removeEventListener("touchstart", comecar); el.removeEventListener("touchend", terminar); };
  }, [raiz]);
}
