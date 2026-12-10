import { useEffect, type RefObject } from "react";
import { EVENTO_TELA } from "../chromeHide";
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
const CARREGANDO = '.esq, .cat-esq, [aria-busy="true"], [data-carregando], .carregando-suave';
/** O destino já pode ser visto: nada carregando à vista e imagens visíveis decodificadas. */
function pronto(conteudo: HTMLElement[]) {
  return conteudo.every(c => {
    if ([c, ...c.querySelectorAll<HTMLElement>(CARREGANDO)].some(e => e.matches(CARREGANDO) && e.getClientRects().length)) return false;
    return [...c.querySelectorAll("img")].every(i => { if (i.complete) return true; const r = i.getBoundingClientRect(); return !r.width || r.top > window.innerHeight || r.bottom < 0; });
  });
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
  if (info.principal) {
    const c = raiz.querySelector<HTMLElement>(":scope > .mobile-conteudo");
    return !c ? [] : getComputedStyle(c).display === "contents" ? ([...c.children] as HTMLElement[]) : [c];
  }
  const l: HTMLElement[] = [];
  for (let s = info.barra.nextElementSibling; s; s = s.nextElementSibling) l.push(s as HTMLElement);
  return l;
}

/** Linha onde o conteúdo trocado começa a aparecer: topo da tela ou, nas abas internas, a base da barra. */
const limiteDe = (info: Barra, raiz: Element) => { const topo = raiz.getBoundingClientRect().top; return info.principal ? topo : Math.max(topo, info.barra.getBoundingClientRect().bottom); };
const topoDe = (e: Element) => e.getBoundingClientRect().top - (parseFloat(getComputedStyle(e).marginTop) || 0);
/** Onde o conteúdo está em relação a essa linha: positivo é respiro; negativo é o quanto já rolou para cima. */
const deslocDe = (info: Barra, raiz: Element) => { const c = conteudoDe(info, raiz)[0]; return c ? topoDe(c) - limiteDe(info, raiz) : 0; };

/** Retrato de uma aba já visitada: serve de prévia ao lado e para devolver a posição vertical. Nada é remontado para produzi-lo. */
type Retrato = { nos: HTMLElement[]; rolagem: number; desloc: number; esquerda: number; largura: number };
function retratar(info: Barra, raiz: Element): Retrato | null {
  const conteudo = conteudoDe(info, raiz); if (!conteudo.length) return null;
  const caixa = raiz.getBoundingClientRect(), primeiro = conteudo[0].getBoundingClientRect();
  const nos = conteudo.map(c => {
    const copia = c.cloneNode(true) as HTMLElement;
    // cópia inerte: sem identificadores nem nomes (um radio copiado desmarcaria o verdadeiro)
    [copia, ...copia.querySelectorAll<HTMLElement>("[id], [name], [data-testid]")].forEach(e => { e.removeAttribute("id"); e.removeAttribute("name"); e.removeAttribute("data-testid"); });
    const originais = c.querySelectorAll<HTMLInputElement>("input, textarea, select");
    copia.querySelectorAll<HTMLInputElement>("input, textarea, select").forEach((campo, k) => { if (originais[k] && originais[k].type !== "file") campo.value = originais[k].value; });
    copia.querySelectorAll("img").forEach(img => { img.loading = "eager"; img.decoding = "sync"; });
    return copia;
  });
  return { nos, rolagem: raiz.scrollTop, desloc: topoDe(conteudo[0]) - limiteDe(info, raiz), esquerda: primeiro.left - caixa.left, largura: primeiro.width };
}

/** Onde a vizinha vai aparecer depois da troca, para a prévia já nascer ali. */
function destinoEm(info: Barra, raiz: Element, atual: number, retrato: Retrato | undefined): number {
  if (info.principal) return retrato?.desloc ?? atual;
  return atual - (rolagemDe(raiz, atual, retrato) - raiz.scrollTop);
}
/** Rolagem da aba de destino. Com as abas paradas no topo, volta exatamente aonde a pessoa a deixou (ou ao começo dela); o valor
 *  guardado é a rolagem, que não muda quando o cabeçalho recolhe ou reaparece. */
function rolagemDe(raiz: Element, atual: number, retrato: Retrato | undefined): number {
  if (atual >= 0) return raiz.scrollTop;
  return retrato && retrato.desloc < 0 ? retrato.rolagem : raiz.scrollTop + atual;
}

function montarPrevia(info: Barra, raiz: HTMLElement, retrato: Retrato | undefined, desloc: number): HTMLElement {
  const caixa = raiz.getBoundingClientRect();
  const conteudo = conteudoDe(info, raiz);
  const topo = limiteDe(info, raiz);
  const previa = document.createElement("div");
  previa.className = "gesto-previa"; previa.setAttribute("aria-hidden", "true"); previa.setAttribute("inert", "");
  Object.assign(previa.style, { left: `${caixa.left}px`, width: `${caixa.width}px`, top: `${topo}px`, height: `${Math.max(0, caixa.bottom - topo)}px` });
  // repete as classes dos ancestrais para o retrato ter a mesma aparência do conteúdo vivo
  let dentro: HTMLElement = previa;
  const cadeia: Element[] = [];
  for (let a = conteudo[0]?.parentElement ?? null; a; a = a.parentElement) { cadeia.unshift(a); if (a === raiz) break; }
  for (const a of cadeia) { const d = document.createElement("div"); d.className = `gesto-casca ${a.className}`; dentro.append(d); dentro = d; }
  const folha = dentro;
  if (retrato) {
    Object.assign(folha.style, { position: "relative", top: `${desloc}px`, marginLeft: `${retrato.esquerda}px`, width: `${retrato.largura}px` });
    folha.append(...retrato.nos.map(n => n.cloneNode(true)));
  } else folha.innerHTML = '<div class="esq esq-cartoes gesto-esqueleto">' + '<div class="esq-topo esq-cartao"><span class="esq-imagem"></span><span class="esq-textos"><span class="esq-barra alta" style="width:55%"></span><span class="esq-barra" style="width:35%"></span></span></div>'.repeat(4) + "</div>";
  (raiz.parentElement ?? document.body).append(previa);
  return previa;
}

type Arrasto = Barra & { atual: number; linha: HTMLElement; conteudo: HTMLElement[]; previa?: HTMLElement; lado: 1 | -1 | 0; x: number; t: number; velocidade: number };

/** Um gesto horizontal passa para a aba vizinha acompanhando o dedo, com a vizinha entrando pela lateral. As bordas ficam livres para o
 *  "voltar" do sistema. `escopo` muda com usuário, campanha e visão: retratos de um nunca aparecem no outro. */
export function useDeslizarAbas(raiz: RefObject<HTMLElement>, escopo = "") {
  useEffect(() => {
    const el = raiz.current; if (!el) return;
    const retratos = new WeakMap<Element, Map<string, Retrato>>();
    let inicio: { x: number; y: number; alvo: Element; eixo?: "x" | "y" } | null = null, arrasto: Arrasto | null = null, ocupado = false;
    let revelar: (() => void) | null = null;   // prévia ainda por cima, à espera do conteúdo definitivo

    const guardar = (info: Barra) => {
      if (info.i < 0) return;
      const r = retratar(info, el); if (!r) return;
      let m = retratos.get(info.barra); if (!m) retratos.set(info.barra, (m = new Map()));
      m.set(rotulo(info.botoes[info.i]), r);
    };
    /** Barra parada no topo: leva a aba de destino ao ponto em que a pessoa a deixou (ou ao começo dela). */
    const devolverPosicao = (info: Barra, rolagem: number) => {
      if (!conteudoDe(info, el).length || Math.abs(el.scrollTop - rolagem) < 1) return;
      el.scrollTop = rolagem;
      window.dispatchEvent(new CustomEvent(EVENTO_TELA, { detail: { porGesto: true } }));   // ajuste automático não recolhe nem mostra as barras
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
      return { ...info, atual: deslocDe(info, el), linha, conteudo, lado: 0, x: 0, t: 0, velocidade: 0 };
    };
    /** Posição atual do arrasto: conteúdo, vizinha e indicador juntos. `dx` negativo anda para a direita. */
    const posicionar = (a: Arrasto, dx: number, transicao: string) => {
      const largura = el.clientWidth || window.innerWidth || 360, vizinha = a.botoes[a.i + (dx < 0 ? 1 : -1)], lado = dx < 0 ? 1 : -1;
      const passo = vizinha ? Math.max(-largura, Math.min(largura, dx)) : dx * .18;   // na ponta, resiste
      if (a.lado !== lado) {
        a.previa?.remove();
        const retrato = vizinha ? retratos.get(a.barra)?.get(rotulo(vizinha)) : undefined;
        a.previa = vizinha ? montarPrevia(a, el, retrato, destinoEm(a, el, a.atual, retrato)) : undefined;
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
      const largura = el.clientWidth || window.innerWidth || 360;
      const guardado = retratos.get(a.barra)?.get(rotulo(destino));
      const alvo = destinoEm(a, el, a.atual, guardado), rolagem = rolagemDe(el, a.atual, guardado);
      posicionar(a, -a.lado * largura, SUAVE);
      window.setTimeout(() => {
        // a prévia segura a tela até o conteúdo de verdade estar montado, carregado e no lugar
        for (const c of a.conteudo) { c.style.transition = ""; c.style.transform = ""; }
        trocar(destino);
        let acabou = false;
        const fim = () => { if (acabou) return; acabou = true; revelar = null; limpar(a); ocupado = false; };
        revelar = fim;
        const limite = Date.now() + 1500;
        const conferir = () => {
          if (acabou) return;
          const montado = pronto(conteudoDe(a, el));
          if (montado && !a.principal && a.atual < 0) devolverPosicao(a, rolagem);
          const noLugar = !a.principal || alvo >= 0 || Math.abs(deslocDe(a, el) - alvo) < 2;
          if ((montado && noLugar) || Date.now() > limite) depoisDeDesenhar(2, fim); else window.setTimeout(conferir, 40);
        };
        depoisDeDesenhar(2, conferir);
      }, 230);
    };
    const trocar = (destino: HTMLButtonElement) => { ultimaTroca = Date.now(); porGesto = true; destino.click(); porGesto = false; };
    let porGesto = false;
    // toque numa aba também guarda o retrato da que está saindo, para a prévia do próximo gesto
    const aoTocarAba = (e: Event) => {
      if (porGesto) return;
      revelar?.();
      const botao = (e.target as Element | null)?.closest?.("button"); if (!botao) return;
      const app = el.parentElement, principal = botao.closest<HTMLElement>(".mobile-bottom-nav"), interna = botao.closest<HTMLElement>(BARRAS);
      if (principal && app?.contains(principal)) guardar(lerBarra(principal, true));
      else if (interna && el.contains(interna)) {
        const info = lerBarra(interna, false);
        if (info.i < 0 || info.botoes[info.i] === botao) return;
        guardar(info);
        const atual = deslocDe(info, el), rolagem = rolagemDe(el, atual, retratos.get(interna)?.get(rotulo(botao)));
        if (atual < 0) depoisDeDesenhar(2, () => devolverPosicao(info, rolagem));
      }
    };

    const largar = () => { if (arrasto) limpar(arrasto); arrasto = null; };
    const comecar = (e: TouchEvent) => {
      revelar?.();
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
      const atual = deslocDe(info, el), rolagem = rolagemDe(el, atual, retratos.get(info.barra)?.get(rotulo(vizinha)));
      trocar(vizinha);
      if (!info.principal && atual < 0) depoisDeDesenhar(2, () => devolverPosicao(info, rolagem));
    };
    const cancelar = () => { inicio = null; largar(); };
    const app = el.parentElement ?? el;
    app.addEventListener("click", aoTocarAba, true);
    el.addEventListener("touchstart", comecar, { passive: true });
    el.addEventListener("touchmove", mover, { passive: true });
    el.addEventListener("touchend", terminar, { passive: true });
    el.addEventListener("touchcancel", cancelar, { passive: true });
    return () => { revelar?.(); largar(); app.removeEventListener("click", aoTocarAba, true); el.removeEventListener("touchstart", comecar); el.removeEventListener("touchmove", mover); el.removeEventListener("touchend", terminar); el.removeEventListener("touchcancel", cancelar); };
  }, [raiz, escopo]);
}
