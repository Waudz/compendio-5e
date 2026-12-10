// Aplicativo instalável: registro do service worker, aviso de versão nova e convite de instalação. Só no build oficial.
let aplicando = false;
export type PedidoDeInstalacao = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
let instalacao: PedidoDeInstalacao | null = null;
const ouvintes = new Set<() => void>();
export const instalacaoDisponivel = () => instalacao;
export const aoMudarInstalacao = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); instalacao = e as PedidoDeInstalacao; ouvintes.forEach(f => f()); });
  window.addEventListener("appinstalled", () => { instalacao = null; ouvintes.forEach(f => f()); });
}
export const instalado = () => window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

/** Função que aplica a versão nova (recarrega a página), quando há uma esperando. */
let atualizacao: (() => void) | null = null;
export const atualizacaoDisponivel = () => atualizacao;
/** "Depois" só esconde o aviso: a versão nova continua esperando e pode ser aplicada pelo Perfil. */
let adiada = false;
export const avisoDeAtualizacao = () => (adiada ? null : atualizacao);
export const dispensarAtualizacao = () => { adiada = true; ouvintes.forEach(f => f()); };
/** Pergunta ao servidor se há versão nova. `null`: não deu para conferir (sem service worker ou sem rede). */
let registro: ServiceWorkerRegistration | null = null;
export async function verificarAtualizacao(): Promise<"atualizado" | "disponivel" | null> {
  if (atualizacao) return "disponivel";
  if (!registro) return null;
  try { await registro.update(); } catch { return null; }
  return atualizacao || registro.waiting || registro.installing ? "disponivel" : "atualizado";
}
export function registrarPwa(): void {
  if (!("serviceWorker" in navigator) || !import.meta.env.PROD || __PREVIEW_DEMO__) return;
  const base = import.meta.env.BASE_URL;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (aplicando) window.location.reload(); });
  void navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).then(reg => {
    const avisar = () => { const espera = reg.waiting; if (espera && navigator.serviceWorker.controller) { adiada = false; atualizacao = () => { aplicando = true; (reg.waiting ?? espera).postMessage("ATUALIZAR"); window.setTimeout(() => window.location.reload(), 4000); /* se a troca não vier, recarregar já traz a versão nova da rede */ }; ouvintes.forEach(f => f()); } };
    registro = reg;
    avisar();
    reg.addEventListener("updatefound", () => { const novo = reg.installing; novo?.addEventListener("statechange", () => { if (novo.state === "installed") avisar(); }); });
    const verificar = () => { void reg.update().catch(() => {}); };
    document.addEventListener("visibilitychange", () => { if (!document.hidden) verificar(); });
    window.setInterval(verificar, 30 * 60 * 1000);
  }, () => { /* sem service worker o aplicativo funciona igual, só não é instalável */ });
}
