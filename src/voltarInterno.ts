// "Voltar" tratado por uma tela interna (ex.: edição da ficha) antes da navegação por abas (computador) ou por telas (celular).
// Quem trata devolve true. O mesmo evento é consultado por mais de um ouvinte de `popstate`: a resposta é calculada uma vez só.
type Interceptor = (evento?: Event) => boolean;
const pilha: Interceptor[] = [];
const respondidos = new WeakMap<Event, boolean>();

export function registrarVoltar(f: Interceptor): () => void {
  pilha.push(f);
  return () => { const i = pilha.lastIndexOf(f); if (i >= 0) pilha.splice(i, 1); };
}

let noCelular = false, ignorarPopstate = false;
/** Mobile.tsx avisa quando está na tela (só no celular o histórico é refeito com `go(1)`). */
export const definirCelular = (v: boolean) => { noCelular = v; };
/** O popstate causado por `refazerEntrada` não é um novo "voltar": quem trata popstate pergunta antes. */
export function popstateProprio(): boolean { if (!ignorarPopstate) return false; ignorarPopstate = false; return true; }
/** Depois de um interceptor consumir o gesto Voltar, devolve o histórico ao ponto em que a tela estava.
 *  No celular volta à entrada seguinte (`go(1)`), que já existia e nasceu de um toque: recriar com pushState, fora de um toque, deixa a
 *  entrada "pulável" e o gesto seguinte fecha o app (visto no registro do aparelho, 18/12). Sem gesto de aparelho (botão do app), empilha como antes. */
export function refazerEntrada(evento: Event | undefined, estado: unknown): void {
  if (evento && noCelular) { ignorarPopstate = true; window.setTimeout(() => { ignorarPopstate = false; }, 800); window.history.go(1); return; }
  window.history.pushState(estado, "", window.location.href);
}

export function consumirVoltar(evento?: Event): boolean {
  const ja = evento ? respondidos.get(evento) : undefined;
  if (ja !== undefined) return ja;
  let consumido = false;
  for (let i = pilha.length - 1; i >= 0 && !consumido; i--) consumido = pilha[i](evento);
  if (evento) respondidos.set(evento, consumido);
  return consumido;
}

/** Alguém abriu o personagem pela interface (lista, Início, link): a tela dele deve mostrar a ficha, não uma edição esquecida. */
export const EVENTO_ABRIR_FICHA = "compendio:abrir-ficha";
export const pedirFicha = (id: string) => { window.dispatchEvent(new CustomEvent<string>(EVENTO_ABRIR_FICHA, { detail: id })); };
/** Uma tela pede para ser fechada (ex.: cancelar a criação de um personagem que nunca foi salvo). */
export const EVENTO_FECHAR_TELA = "compendio:fechar-tela";
export const pedirFechamento = (tabId: string) => { window.dispatchEvent(new CustomEvent<string>(EVENTO_FECHAR_TELA, { detail: tabId })); };

/** Falso quando o elemento está numa aba oculta do espaço de trabalho. */
export function estaVisivel(el: HTMLElement | null): boolean {
  if (!el || !el.isConnected) return false;
  for (let n: HTMLElement | null = el; n; n = n.parentElement) if (n.hidden || n.style.display === "none") return false;
  return true;
}

// ---------------------------------------------------------------- um personagem, uma aba
/** id do personagem (do servidor) → ref da aba `criador:novo-…` onde ele nasceu. Vale enquanto a página estiver aberta. */
const aliases = new Map<string, string>();
export const registrarAliasPersonagem = (personagem: string, refAba: string) => { if (personagem !== refAba) aliases.set(personagem, refAba); };
export const aliasDoPersonagem = (personagem: string) => aliases.get(personagem) ?? null;
