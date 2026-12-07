// Ponte entre o texto narrativo guardado (parágrafos separados por linha em branco, `## ` para subtítulo e `@[nome](id)` para citações)
// e os blocos do BlockNote usados para editá-lo. O formato guardado não muda; só a edição: o usuário vê o nome do registro, nunca o ID.
import type { BlocoTexto } from "../inicio";

/** `@[nome](id)`: id de registro da campanha (UUID) ou do catálogo (`monster-`, `item-`, `magia-`). */
export const REF = /@\[([^\]\n]{1,120})\]\(([0-9a-fA-F-]{36}|(?:monster|item|magia)-[A-Za-z0-9_-]{1,100})\)/g;
/** Endereço interno que marca uma citação dentro do editor (o BlockNote só aceita ligações com endereço válido). */
export const PREFIXO_CITACAO = "https://citacao.compendio.local/";

export const idDaCitacao = (id: string) => (id.length === 36 && /^[0-9a-fA-F-]+$/.test(id) ? id.toLowerCase() : id);

type Texto = { type: "text"; text: string; styles: Record<string, never> };
type Inline = Texto | { type: "link"; href: string; content: Texto[] };
const texto = (t: string): Texto => ({ type: "text", text: t, styles: {} });

function inlines(p: string): Inline[] {
  const saida: Inline[] = [];
  let ultimo = 0;
  for (const m of p.matchAll(REF)) {
    if (m.index > ultimo) saida.push(texto(p.slice(ultimo, m.index)));
    saida.push({ type: "link", href: PREFIXO_CITACAO + idDaCitacao(m[2]), content: [texto(m[1])] });
    ultimo = m.index + m[0].length;
  }
  if (ultimo < p.length) saida.push(texto(p.slice(ultimo)));
  return saida;
}

/** Texto guardado → blocos do editor. */
export function marcacaoParaBlocos(t: string): BlocoTexto[] {
  const blocos: BlocoTexto[] = [];
  for (const p of (t ?? "").split(/\n{2,}/).map(x => x.trim()).filter(Boolean)) {
    const titulo = /^##\s+(.+?)(?:\n([\s\S]*))?$/.exec(p);
    if (titulo) {
      blocos.push({ type: "heading", props: { level: 2 }, content: inlines(titulo[1]) } as unknown as BlocoTexto);
      if (titulo[2]?.trim()) blocos.push({ type: "paragraph", content: inlines(titulo[2].trim()) } as unknown as BlocoTexto);
    } else blocos.push({ type: "paragraph", content: inlines(p) } as unknown as BlocoTexto);
  }
  return blocos;
}

type Conteudo = { type?: string; text?: string; href?: string; content?: Conteudo[] | string };
function planificar(c: unknown): string {
  if (typeof c === "string") return c;
  if (!Array.isArray(c)) return "";
  return (c as Conteudo[]).map(i => {
    if (i.type === "link" && i.href?.startsWith(PREFIXO_CITACAO)) return `@[${planificar(i.content).replace(/[[\]\n]/g, " ").trim()}](${i.href.slice(PREFIXO_CITACAO.length)})`;
    if (i.type === "link") return planificar(i.content);
    return i.text ?? "";
  }).join("");
}

/** Blocos do editor → texto guardado. Formatação além de subtítulo e citação não é guardada, como antes. */
export function blocosParaMarcacao(blocos: BlocoTexto[]): string {
  let saida = "", anteriorTitulo = false;
  for (const b of blocos ?? []) {
    const bloco = b as unknown as { type: string; content?: unknown; props?: { level?: number } };
    const t = planificar(bloco.content).replace(/\s+$/, "");
    if (!t.trim()) { anteriorTitulo = false; continue; }
    const titulo = bloco.type === "heading";
    saida += (saida ? (anteriorTitulo && !titulo ? "\n" : "\n\n") : "") + (titulo ? `## ${t.replace(/\n/g, " ")}` : t);
    anteriorTitulo = titulo;
  }
  return saida;
}

type No = { type?: string; text?: string; href?: string; content?: unknown; styles?: Record<string, unknown> };
const percorrer = (v: unknown, lista: (itens: unknown[]) => unknown[]): unknown => Array.isArray(v) ? lista(v).map(x => percorrer(x, lista))
  : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, percorrer(x, lista)])) : v;

/** Blocos guardados → blocos do editor: o texto interno `@[nome](id)` vira uma ligação com o nome. */
export function blocosComCitacoes(blocos: BlocoTexto[]): BlocoTexto[] {
  return percorrer(blocos, itens => itens.flatMap(item => {
    const i = item as No;
    if (!i || i.type !== "text" || typeof i.text !== "string" || !i.text.includes("@[")) return [item];
    const saida: unknown[] = [], estilos = i.styles ?? {};
    let ultimo = 0;
    for (const m of i.text.matchAll(REF)) {
      if (m.index > ultimo) saida.push({ ...i, text: i.text.slice(ultimo, m.index) });
      saida.push({ type: "link", href: PREFIXO_CITACAO + idDaCitacao(m[2]), content: [{ type: "text", text: m[1], styles: estilos }] });
      ultimo = m.index + m[0].length;
    }
    if (!ultimo) return [item];
    if (ultimo < i.text.length) saida.push({ ...i, text: i.text.slice(ultimo) });
    return saida;
  })) as BlocoTexto[];
}
/** Blocos do editor → blocos guardados (o formato de sempre, que o servidor saneia para o jogador). */
export function blocosComMarcacao(blocos: BlocoTexto[]): BlocoTexto[] {
  return percorrer(blocos, itens => itens.map(item => {
    const i = item as No;
    if (!i || i.type !== "link" || !i.href?.startsWith(PREFIXO_CITACAO)) return item;
    return { type: "text", text: planificar([i]), styles: (Array.isArray(i.content) ? (i.content[0] as No | undefined)?.styles : undefined) ?? {} };
  })) as BlocoTexto[];
}
