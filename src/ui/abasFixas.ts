/** Regra única das fichas. O cabeçalho é um só, compartilhado pelas abas: rola junto com a página até as abas grudarem no topo.
 *  Trocar de aba nunca o mexe: se está à vista (todo ou em parte), fica exatamente onde está; se já saiu, continua fora, e cada aba volta
 *  ao ponto do próprio conteúdo em que foi deixada. Uma só rolagem, sem contêineres concorrentes. */
import { EVENTO_TELA } from "../chromeHide";
const ABAS = ".ficha-subnav:not(.mobile-abas-combate)";
const memoria = new WeakMap<HTMLElement, Map<string, number>>();

export function quemRola(el: Element): HTMLElement | null {
  for (let a = el.parentElement; a; a = a.parentElement) if (/(auto|scroll)/.test(getComputedStyle(a).overflowY) && a.scrollHeight > a.clientHeight) return a;
  return null;
}
const topoFixo = (barra: HTMLElement) => parseFloat(getComputedStyle(barra).top) || 0;
/** Rolagem em que as abas grudam (o cabeçalho acabou de sair). */
function pontoDeGrudar(rola: HTMLElement, barra: HTMLElement): number | null {
  const antes = barra.previousElementSibling; if (!antes) return null;
  const posicao = antes.getBoundingClientRect().bottom - rola.getBoundingClientRect().top + rola.scrollTop + parseFloat(getComputedStyle(barra).marginTop || "0");
  return Math.max(0, posicao - topoFixo(barra));
}
/** Quanto do conteúdo de cada aba já tinha rolado, com o cabeçalho fora. */
export const conteudoRolado = (barra: HTMLElement, rotulo: string) => memoria.get(barra)?.get(rotulo) ?? 0;
/** Para a prévia do gesto: quanto o conteúdo da aba atual está rolado, ou null com o cabeçalho ainda à vista. */
export function rolagemAlemDoCabecalho(barra: HTMLElement): number | null {
  const rola = barra.matches(ABAS) ? quemRola(barra) : null, ponto = rola && pontoDeGrudar(rola, barra);
  return rola && ponto !== null && rola.scrollTop >= ponto - 1 ? rola.scrollTop - ponto : null;
}

export function manterAbasNoTopo(raiz: Document = document) {
  const aoClicar = (e: Event) => {
    const botao = (e.target as Element | null)?.closest?.("button"), barra = botao?.closest<HTMLElement>(ABAS), pai = barra?.parentElement;
    if (!botao || !barra || !pai || botao.disabled) return;
    const anterior = barra.querySelector("button.active, button[aria-current='true'], button[aria-selected='true']");
    const rola = quemRola(barra);
    if (anterior === botao || !rola) return;
    const ponto = pontoDeGrudar(rola, barra); if (ponto === null) return;
    const atual = rola.scrollTop, grudada = atual >= ponto - 1;
    let guardado = memoria.get(barra); if (!guardado) memoria.set(barra, (guardado = new Map()));
    guardado.set(anterior?.textContent ?? "", grudada ? Math.max(0, atual - ponto) : 0);
    const fixo = grudada ? ponto : atual, alvo = grudada ? ponto + (guardado.get(botao.textContent ?? "") ?? 0) : atual;
    // a ficha nunca fica mais baixa que o necessário para o cabeçalho continuar onde está, mesmo numa aba curta
    const topoDoPai = pai.getBoundingClientRect().top - rola.getBoundingClientRect().top + atual;
    const altura = (rolagem: number) => (rolagem > 0 ? `${Math.ceil(rolagem + rola.clientHeight - topoDoPai)}px` : "");
    // enquanto o conteúdo é trocado, sobra altura para o navegador não corrigir a rolagem sozinho (era o salto do cabeçalho)
    pai.style.minHeight = altura(Math.max(atual, alvo, fixo));
    let tentativas = 8;
    const colocar = () => {
      if (!barra.isConnected) return;
      if (Math.abs(rola.scrollTop - alvo) >= 1) {
        rola.scrollTop = alvo;
        window.dispatchEvent(new CustomEvent(EVENTO_TELA, { detail: { porGesto: true } }));   // ajuste automático não recolhe nem mostra as barras
      }
      // conteúdo carregado aos poucos: insiste por alguns quadros
      if (Math.abs(rola.scrollTop - alvo) >= 1 && --tentativas > 0) { requestAnimationFrame(colocar); return; }
      pai.style.minHeight = altura(Math.max(fixo, rola.scrollTop));
    };
    requestAnimationFrame(colocar);
  };
  raiz.addEventListener("click", aoClicar, true);
  return () => raiz.removeEventListener("click", aoClicar, true);
}
