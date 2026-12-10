import { useEffect, type RefObject } from "react";
import "./deslizar.css";

/** Barras de abas internas das fichas e janelas. Sem nenhuma à vista, o gesto anda pela barra inferior do aplicativo. */
const BARRAS = '.ficha-subnav, [role="tablist"]';
const IGNORAR = 'input, textarea, select, [contenteditable="true"], .ProseMirror, [role="slider"], .ini-faixa, .sem-gesto';

let ultimaTroca = 0;
/** A tela acabou de ser trocada por gesto: as barras do celular ficam como estavam. */
export const trocaPorGesto = () => Date.now() - ultimaTroca < 800;

/** Há algo entre o toque e a raiz que rola na horizontal (tabela, faixa de turnos, a própria barra de abas)? */
function rolaDeLado(el: Element | null, raiz: Element) {
  for (; el && el !== raiz; el = el.parentElement) if (el.scrollWidth > el.clientWidth + 4 && /(auto|scroll)/.test(getComputedStyle(el).overflowX)) return true;
  return false;
}
const ativa = (b: HTMLButtonElement) => b.getAttribute("aria-selected") === "true" || b.getAttribute("aria-pressed") === "true" || b.getAttribute("aria-current") === "page" || b.classList.contains("ativo") || b.classList.contains("active");
const rotulo = (b: Element) => b.textContent ?? "";
/** Roda depois de alguns quadros desenhados; sem quadros (app em segundo plano), roda por tempo, para o gesto nunca travar. */
function depoisDeDesenhar(quadros: number, fazer: () => void) {
  let feito = false;
  const rodar = () => { if (!feito) { feito = true; fazer(); } };
  const proximo = () => { if (--quadros <= 0) rodar(); else requestAnimationFrame(proximo); };
  requestAnimationFrame(proximo);
  window.setTimeout(rodar, 250);
}
const reduzido = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

type Barra = { barra: HTMLElement; botoes: HTMLButtonElement[]; i: number; principal: boolean };
const lerBarra = (barra: HTMLElement, principal: boolean): Barra => {
  const todos = [...barra.querySelectorAll<HTMLButtonElement>("button")].filter(b => !b.disabled);
  const botoes = principal ? todos.slice(0, -1) : todos;   // o Menu não é uma tela vizinha
  return { barra, botoes, i: botoes.findIndex(ativa), principal };
};
/** A barra que o gesto comanda: a de abas mais próxima do ponto tocado (a de uma janela vale mais que a da página); senão, a inferior,
 *  só nas telas principais (sem botão Voltar) e fora de janelas. */
function barraDe(el: Element, raiz: Element): Barra | null {
  for (let a: Element | null = el; a; a = a.parentElement) {
    const barra = [...a.querySelectorAll<HTMLElement>(BARRAS)].find(b => b.getClientRects().length || !b.closest("[hidden]"));
    if (barra) return lerBarra(barra, false);
    if (a === raiz) break;
  }
  const app = raiz.parentElement, principal = app?.querySelector<HTMLElement>(":scope > .mobile-bottom-nav");
  if (!principal || el.closest('dialog, [role="dialog"], .carta-camada')) return null;
  if (app!.querySelector(':scope > .mobile-topbar [aria-label="Voltar"]:not([hidden])')) return null;
  return lerBarra(principal, true);
}
/** O que muda de uma aba para outra: tudo que vem depois da barra; na navegação principal, a tela inteira. */
function conteudoDe(info: Barra, raiz: Element): HTMLElement[] {
  if (info.principal) { const c = raiz.querySelector<HTMLElement>(":scope > .mobile-conteudo"); return c ? [c] : []; }
  const l: HTMLElement[] = [];
  for (let s = info.barra.nextElementSibling; s; s = s.nextElementSibling) l.push(s as HTMLElement);
  return l;
}

/** Retrato de uma aba já visitada: serve de prévia ao lado e para devolver a posição vertical. Nada é remontado para produzi-lo. */
type Retrato = { nos: HTMLElement[]; escondido: number; esquerda: number; largura: number };
function retratar(info: Barra, raiz: Element): Retrato | null {
  const conteudo = conteudoDe(info, raiz); if (!conteudo.length) return null;
  const caixa = raiz.getBoundingClientRect(), primeiro = conteudo[0].getBoundingClientRect();
  const limite = info.principal ? caixa.top : Math.max(caixa.top, info.barra.getBoundingClientRect().bottom);
  const nos = conteudo.map(c => {
    const copia = c.cloneNode(true) as HTMLElement;
    // cópia inerte: sem identificadores nem nomes (um radio copiado desmarcaria o verdadeiro)
    [copia, ...copia.querySelectorAll<HTMLElement>("[id], [name], [data-testid]")].forEach(e => { e.removeAttribute("id"); e.removeAttribute("name"); e.removeAttribute("data-testid"); });
    const originais = c.querySelectorAll<HTMLInputElement>("input, textarea, select");
    copia.querySelectorAll<HTMLInputElement>("input, textarea, select").forEach((campo, k) => { if (originais[k] && originais[k].type !== "file") campo.value = originais[k].value; });
    return copia;
  });
  return { nos, escondido: Math.max(0, limite - primeiro.top), esquerda: primeiro.left - caixa.left, largura: primeiro.width };
}

function montarPrevia(info: Barra, raiz: HTMLElement, retrato: Retrato | undefined): HTMLElement {
  const caixa = raiz.getBoundingClientRect();
  const conteudo = conteudoDe(info, raiz);
  const topo = info.principal ? caixa.top : Math.max(caixa.top, info.barra.getBoundingClientRect().bottom);
  const previa = document.createElement("div");
  previa.className = "gesto-previa"; previa.setAttribute("aria-hidden", "true"); previa.setAttribute("inert", "");
  Object.assign(previa.style, { left: `${caixa.left}px`, width: `${caixa.width}px`, top: `${topo}px`, height: `${Math.max(0, caixa.bottom - topo)}px` });
  // repete as classes dos ancestrais para o retrato ter a mesma aparência do conteúdo vivo
  let dentro: HTMLElement = previa;
  const cadeia: Element[] = [];
  for (let a = conteudo[0]?.parentElement ?? null; a; a = a.parentElement) { cadeia.unshift(a); if (a === raiz) break; }
  for (const a of cadeia) { const d = document.createElement("div"); d.className = `gesto-casca ${a.className}`; dentro.append(d); dentro = d; }
  const folha = document.createElement("div");
  dentro.append(folha);
  if (retrato) {
    Object.assign(folha.style, { marginTop: `${-retrato.escondido}px`, marginLeft: `${retrato.esquerda}px`, width: `${retrato.largura}px` });
    folha.append(...retrato.nos.map(n => n.cloneNode(true)));
  } else folha.innerHTML = '<div class="esq esq-cartoes gesto-esqueleto">' + '<div class="esq-topo esq-cartao"><span class="esq-imagem"></span><span class="esq-textos"><span class="esq-barra alta" style="width:55%"></span><span class="esq-barra" style="width:35%"></span></span></div>'.repeat(4) + "</div>";
  (raiz.parentElement ?? document.body).append(previa);
  return previa;
}

type Arrasto = Barra & { linha: HTMLElement; conteudo: HTMLElement[]; previa?: HTMLElement; lado: 1 | -1 | 0; x: number; t: number; velocidade: number };

/** Um gesto horizontal passa para a aba vizinha acompanhando o dedo, com a vizinha entrando pela lateral. As bordas ficam livres para o
 *  "voltar" do sistema. `escopo` muda com usuário, campanha e visão: retratos de um nunca aparecem no outro. */
export function useDeslizarAbas(raiz: RefObject<HTMLElement>, escopo = "") {
  useEffect(() => {
    const el = raiz.current; if (!el) return;
    const retratos = new WeakMap<Element, Map<string, Retrato>>();
    let inicio: { x: number; y: number; alvo: Element; eixo?: "x" | "y" } | null = null, arrasto: Arrasto | null = null, ocupado = false;

    const guardar = (info: Barra) => {
      if (info.i < 0) return;
      const r = retratar(info, el); if (!r) return;
      let m = retratos.get(info.barra); if (!m) retratos.set(info.barra, (m = new Map()));
      m.set(rotulo(info.botoes[info.i]), r);
    };
    /** Depois da troca: se a barra estava parada no topo, a aba volta para onde a pessoa a deixou. */
    const devolverPosicao = (info: Barra, destino: HTMLButtonElement, antes: number) => {
      if (info.principal || antes <= 0) return;
      const alvo = retratos.get(info.barra)?.get(rotulo(destino))?.escondido; if (alvo === undefined) return;
      depoisDeDesenhar(2, () => {
        const conteudo = conteudoDe(info, el)[0]; if (!conteudo) return;
        const agora = info.barra.getBoundingClientRect().bottom - conteudo.getBoundingClientRect().top;
        el.scrollTop += alvo - agora;
      });
    };

    const limpar = (a: Arrasto) => {
      a.previa?.remove(); a.linha.remove(); a.barra.classList.remove("arrastando");
      for (const c of a.conteudo) { c.style.transform = ""; c.style.transition = ""; }
      el.classList.remove("em-gesto");
    };
    const iniciar = (info: Barra): Arrasto | null => {
      if (info.i < 0 || reduzido()) return null;
      const conteudo = conteudoDe(info, el); if (!conteudo.length) return null;
      guardar(info);
      const linha = document.createElement("span");
      linha.className = "abas-indicador" + (info.principal ? " no-topo" : ""); linha.setAttribute("aria-hidden", "true");
      if (getComputedStyle(info.barra).position === "static") info.barra.classList.add("arrastando-relativa");
      info.barra.classList.add("arrastando"); info.barra.append(linha);
      el.classList.add("em-gesto");
      return { ...info, linha, conteudo, lado: 0, x: 0, t: 0, velocidade: 0 };
    };
    /** Posição atual do arrasto: conteúdo, vizinha e indicador juntos. `dx` negativo anda para a direita. */
    const posicionar = (a: Arrasto, dx: number, transicao: string) => {
      const largura = el.clientWidth || window.innerWidth || 360, vizinha = a.botoes[a.i + (dx < 0 ? 1 : -1)], lado = dx < 0 ? 1 : -1;
      const passo = vizinha ? Math.max(-largura, Math.min(largura, dx)) : dx * .18;   // na ponta, resiste
      if (a.lado !== lado) {
        a.previa?.remove();
        a.previa = vizinha ? montarPrevia(a, el, retratos.get(a.barra)?.get(rotulo(vizinha))) : undefined;
        a.lado = lado;
      }
      for (const c of a.conteudo) { c.style.transition = transicao; c.style.transform = `translateX(${passo}px)`; }
      if (a.previa) { a.previa.style.transition = transicao; a.previa.style.transform = `translateX(${passo + a.lado * largura}px)`; }
      const atual = a.botoes[a.i], p = vizinha ? Math.min(1, Math.abs(passo) / largura) : 0;
      a.linha.style.transition = transicao;
      a.linha.style.width = `${atual.offsetWidth + ((vizinha?.offsetWidth ?? atual.offsetWidth) - atual.offsetWidth) * p}px`;
      a.linha.style.transform = `translateX(${atual.offsetLeft + ((vizinha?.offsetLeft ?? atual.offsetLeft) - atual.offsetLeft) * p}px)`;
    };
    const SUAVE = "transform .22s cubic-bezier(.2,.7,.3,1), width .22s ease";
    const voltar = (a: Arrasto) => {
      ocupado = true; posicionar(a, 0.01 * -a.lado, SUAVE);
      window.setTimeout(() => { limpar(a); ocupado = false; }, 230);
    };
    const concluir = (a: Arrasto, destino: HTMLButtonElement) => {
      ocupado = true;
      const largura = el.clientWidth || window.innerWidth || 360, antes = retratos.get(a.barra)?.get(rotulo(a.botoes[a.i]))?.escondido ?? 0;
      posicionar(a, -a.lado * largura, SUAVE);
      window.setTimeout(() => {
        // a prévia segura a tela enquanto a aba de verdade monta
        for (const c of a.conteudo) { c.style.transition = ""; c.style.transform = ""; }
        trocar(a, destino, antes);
        depoisDeDesenhar(3, () => { limpar(a); ocupado = false; });
      }, 230);
    };
    const trocar = (info: Barra, destino: HTMLButtonElement, antes: number) => {
      ultimaTroca = Date.now();
      el.classList.add("sem-entrada");   // sem a animação de entrada: a tela já chegou com o dedo
      window.setTimeout(() => el.classList.remove("sem-entrada"), 600);
      porGesto = true; destino.click(); porGesto = false;
      devolverPosicao(info, destino, antes);
    };
    let porGesto = false;
    // toque numa aba também guarda o retrato da que está saindo, para a prévia do próximo gesto
    const aoTocarAba = (e: Event) => {
      if (porGesto) return;
      const botao = (e.target as Element | null)?.closest?.("button"); if (!botao) return;
      const app = el.parentElement, principal = botao.closest<HTMLElement>(".mobile-bottom-nav"), interna = botao.closest<HTMLElement>(BARRAS);
      if (principal && app?.contains(principal)) guardar(lerBarra(principal, true));
      else if (interna && el.contains(interna)) { const info = lerBarra(interna, false), antes = info.i >= 0; if (antes && info.botoes[info.i] !== botao) { guardar(info); devolverPosicao(info, botao as HTMLButtonElement, retratos.get(interna)?.get(rotulo(info.botoes[info.i]))?.escondido ?? 0); } }
    };

    const largar = () => { if (arrasto) limpar(arrasto); arrasto = null; };
    const comecar = (e: TouchEvent) => {
      if (ocupado) return;
      largar();
      const t = e.touches[0], alvo = e.target as Element;
      inicio = e.touches.length === 1 && t.clientX > 24 && t.clientX < window.innerWidth - 24 && !alvo.closest(IGNORAR) && !rolaDeLado(alvo, el) ? { x: t.clientX, y: t.clientY, alvo } : null;
    };
    const mover = (e: TouchEvent) => {
      const de = inicio, t = e.touches[0]; if (!de || !t) return;
      const dx = t.clientX - de.x, dy = t.clientY - de.y;
      if (!de.eixo) {
        if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
        de.eixo = Math.abs(dx) > Math.abs(dy) * 1.5 ? "x" : "y";
        if (de.eixo === "x") { const info = barraDe(de.alvo, el); arrasto = info ? iniciar(info) : null; }
      }
      if (!arrasto) return;
      const agora = performance.now();
      if (arrasto.t) arrasto.velocidade = (t.clientX - arrasto.x) / Math.max(1, agora - arrasto.t);
      arrasto.x = t.clientX; arrasto.t = agora;
      posicionar(arrasto, dx || .01, "none");
    };
    const terminar = (e: TouchEvent) => {
      const de = inicio, a = arrasto; inicio = null; arrasto = null;
      const t = e.changedTouches[0];
      if (!de || !t || de.eixo === "y") { if (a) limpar(a); return; }
      const dx = t.clientX - de.x, dy = t.clientY - de.y;
      if (a) {
        const vizinha = a.botoes[a.i + (dx < 0 ? 1 : -1)];
        const largura = el.clientWidth || window.innerWidth || 360;
        const rapido = Math.abs(a.velocidade) > .45 && Math.abs(dx) > 30 && Math.sign(a.velocidade) === Math.sign(dx);
        if (vizinha && (rapido || Math.abs(dx) > Math.min(120, largura * .3))) concluir(a, vizinha); else voltar(a);
        return;
      }
      if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 2) return;
      const info = barraDe(de.alvo, el); if (!info || info.i < 0) return;
      const vizinha = info.botoes[info.i + (dx < 0 ? 1 : -1)];
      if (!vizinha) return;
      guardar(info);
      trocar(info, vizinha, retratos.get(info.barra)?.get(rotulo(info.botoes[info.i]))?.escondido ?? 0);
    };
    const cancelar = () => { inicio = null; largar(); };
    const app = el.parentElement ?? el;
    app.addEventListener("click", aoTocarAba, true);
    el.addEventListener("touchstart", comecar, { passive: true });
    el.addEventListener("touchmove", mover, { passive: true });
    el.addEventListener("touchend", terminar, { passive: true });
    el.addEventListener("touchcancel", cancelar, { passive: true });
    return () => { largar(); app.removeEventListener("click", aoTocarAba, true); el.removeEventListener("touchstart", comecar); el.removeEventListener("touchmove", mover); el.removeEventListener("touchend", terminar); el.removeEventListener("touchcancel", cancelar); };
  }, [raiz, escopo]);
}
