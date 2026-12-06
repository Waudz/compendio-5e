// Ponte entre o texto narrativo guardado (parágrafos separados por linha em branco, `## ` para subtítulo e `@[nome](id)` para citações)
// e os blocos do BlockNote usados para editá-lo. O formato guardado não muda; só a edição: o usuário vê o nome do registro, nunca o ID.
import type { BlocoTexto } from "../inicio";

const REF = /@\[([^\]\n]{1,120})\]\(([0-9a-fA-F-]{36})\)/g;
/** Endereço interno que marca uma citação dentro do editor (o BlockNote só aceita ligações com endereço válido). */
export const PREFIXO_CITACAO = "https://citacao.compendio.local/";

type Texto = { type: "text"; text: string; styles: Record<string, never> };
type Inline = Texto | { type: "link"; href: string; content: Texto[] };
const texto = (t: string): Texto => ({ type: "text", text: t, styles: {} });

function inlines(p: string): Inline[] {
  const saida: Inline[] = [];
  let ultimo = 0;
  for (const m of p.matchAll(REF)) {
    if (m.index > ultimo) saida.push(texto(p.slice(ultimo, m.index)));
    saida.push({ type: "link", href: PREFIXO_CITACAO + m[2].toLowerCase(), content: [texto(m[1])] });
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
