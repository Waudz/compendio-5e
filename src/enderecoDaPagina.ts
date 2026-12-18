// Endereço próprio de cada tela (no fragmento da URL): colar numa nova guia do navegador abre direto naquela tela.
// Formato: #p=<tipo>:<ref>&c=<id da campanha>. Só no fragmento, para não afetar o convite (?convite=) nem o login.
import { parseTabId, tabId, type TabSpec } from "./workspace";

/** Telas que não têm endereço (rascunhos que só existem na aba onde foram criados). */
const SEM_ENDERECO = new Set(["nova", "criador"]);

export const fragmentoDaPagina = (s: TabSpec, campanha?: string | null) => {
  if (SEM_ENDERECO.has(s.kind)) return "";
  const q = new URLSearchParams({ p: tabId(s) });
  if (campanha && campanha !== "nenhuma") q.set("c", campanha);
  return `#${q.toString()}`;
};

/** Endereço completo (mesmo aplicativo, mesma base), sem o convite. */
export const urlDaPagina = (s: TabSpec, campanha?: string | null, base: Location = window.location) => {
  const f = fragmentoDaPagina(s, campanha);
  return f ? `${base.origin}${base.pathname}${f}` : null;
};

/** Lê a tela pedida no fragmento da URL (ou null). */
export function lerEndereco(hash: string = window.location.hash): { spec: TabSpec; campanha?: string } | null {
  if (!hash.startsWith("#p=") && !hash.includes("&p=")) return null;
  const q = new URLSearchParams(hash.slice(1));
  const alvo = parseTabId(q.get("p")), c = q.get("c") ?? undefined;
  if (!alvo || SEM_ENDERECO.has(alvo.kind)) return null;
  return { spec: alvo, campanha: c && /^[\w-]{1,64}$/.test(c) ? c : undefined };
}

/** Abre a tela numa nova guia do navegador. */
export function abrirEmNovaAbaDoNavegador(s: TabSpec, campanha?: string | null) {
  const url = urlDaPagina(s, campanha);
  if (url) window.open(url, "_blank", "noopener");
}

/** True quando o app foi aberto por uma navegação nova (favorito, digitar o endereço), false ao recarregar ou voltar. */
export function entradaNova(): boolean {
  try {
    const t = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type;
    return t === "navigate";
  } catch { return false; }
}
