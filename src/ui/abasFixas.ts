/** Regra única das fichas: só a barra da janela fica parada; o cabeçalho rola junto e as abas grudam no topo. Ao trocar de aba com as abas já
 *  grudadas, o novo conteúdo começa do início, sem o cabeçalho voltar e sem herdar a posição da aba anterior. */
const ABAS = ".ficha-subnav:not(.mobile-abas-combate)";

function quemRola(el: Element): HTMLElement | null {
  for (let a = el.parentElement; a; a = a.parentElement) if (/(auto|scroll)/.test(getComputedStyle(a).overflowY) && a.scrollHeight > a.clientHeight) return a;
  return null;
}

export function manterAbasNoTopo(raiz: Document = document) {
  const aoClicar = (e: Event) => {
    const botao = (e.target as Element | null)?.closest?.("button"), barra = botao?.closest<HTMLElement>(ABAS);
    const antes = barra?.previousElementSibling, rola = barra && quemRola(barra);
    if (!barra || !antes || !rola) return;
    // onde as abas estariam sem grudar: logo depois do cabeçalho
    const posicao = () => antes.getBoundingClientRect().bottom - rola.getBoundingClientRect().top + rola.scrollTop + parseFloat(getComputedStyle(barra).marginTop || "0");
    const topo = parseFloat(getComputedStyle(barra).top) || 0;
    if (rola.scrollTop + 1 < posicao() - topo) return;
    requestAnimationFrame(() => {
      if (!barra.isConnected) return;
      const conteudo = barra.parentElement?.querySelector<HTMLElement>(":scope > .ficha-conteudo") ?? barra.parentElement?.lastElementChild as HTMLElement | null;
      // conteúdo curto não pode puxar o cabeçalho de volta
      if (conteudo && conteudo !== barra) conteudo.style.minHeight = `${Math.max(0, rola.clientHeight - barra.offsetHeight - Math.max(0, topo))}px`;
      rola.scrollTop = Math.max(0, posicao() - topo);
    });
  };
  raiz.addEventListener("click", aoClicar, true);
  return () => raiz.removeEventListener("click", aoClicar, true);
}
