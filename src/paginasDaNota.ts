// Páginas dentro de uma anotação, sem migração: o texto de todas as páginas fica junto em `content` (então busca, prévia e
// links @ seguem lendo tudo) e `meta.paginas` guarda só a divisão: id, título e quantos blocos de cima cada página tem.
// Anotação sem `meta.paginas` é uma página só ("Página 1") com todo o texto.
import type { BlocoTexto } from "./inicio";

export type Pagina = { id: string; titulo: string; blocos: BlocoTexto[] };
export const MAX_PAGINAS = 40;
export const TITULO_PADRAO = (n: number) => `Página ${n}`;
const novoId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const paragrafoVazio = (): BlocoTexto => ({ type: "paragraph", content: [] });

type Divisao = { id: string; titulo: string; n: number };
const lerDivisao = (meta: Record<string, unknown> | undefined): Divisao[] | null => {
  const l = meta?.paginas;
  if (!Array.isArray(l) || !l.length) return null;
  const ok = l.filter((p): p is Divisao => !!p && typeof p.id === "string" && typeof p.titulo === "string" && Number.isInteger(p.n) && p.n >= 0);
  return ok.length === l.length ? ok : null;
};

/** Separa o conteúdo salvo em páginas. Se a divisão não bate com o texto, tudo vira uma página só (nada se perde). */
export function paginasDaNota(content: BlocoTexto[], meta?: Record<string, unknown>): Pagina[] {
  const d = lerDivisao(meta);
  if (!d || d.reduce((s, p) => s + p.n, 0) !== content.length) return [{ id: "p1", titulo: "", blocos: content }];
  let i = 0;
  return d.map(p => { const blocos = content.slice(i, i + p.n); i += p.n; return { id: p.id, titulo: p.titulo, blocos }; });
}

/** Monta o que vai para o servidor: o texto junto e a divisão (só quando há mais de uma página ou nome próprio). */
export function juntarPaginas(paginas: Pagina[], metaAtual: Record<string, unknown> = {}): { content: BlocoTexto[]; meta: Record<string, unknown> } {
  const { paginas: _antes, ...resto } = metaAtual; void _antes;
  const content = paginas.flatMap(p => p.blocos);
  const simples = paginas.length === 1 && !paginas[0].titulo.trim();
  return { content, meta: simples ? resto : { ...resto, paginas: paginas.map(p => ({ id: p.id, titulo: p.titulo.trim().slice(0, 60), n: p.blocos.length })) } };
}

export const tituloDaPagina = (p: Pagina, i: number) => p.titulo.trim() || TITULO_PADRAO(i + 1);
export const novaPagina = (): Pagina => ({ id: novoId(), titulo: "", blocos: [paragrafoVazio()] });
export const mover = <T,>(l: T[], de: number, para: number): T[] => { if (de === para || de < 0 || para < 0 || de >= l.length || para >= l.length) return l; const c = l.slice(); const [x] = c.splice(de, 1); c.splice(para, 0, x); return c; };
