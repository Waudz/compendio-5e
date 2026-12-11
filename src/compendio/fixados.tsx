// Registros fixados: um atalho por usuário e por campanha, igual em Locais, Personagens (NPCs) e Organizações.
// Fixar só guarda a ordem dos atalhos (neste navegador e, quando as migrações 0057 e 0058 existem, no servidor por usuário e campanha);
// nenhum atributo, vínculo ou conhecimento do registro muda, e o que o
// usuário não pode ver nunca chega à lista (ela é filtrada pelos registros que a própria tela já recebeu).
import { ArrowDown, ArrowUp, Pin, PinOff, type LucideIcon } from "lucide-react";
import { useEffect, useMemo, useSyncExternalStore, type DragEvent, type MouseEvent } from "react";
import { useAuth } from "../AuthContext";
import { useCampaigns } from "../CampaignsContext";
import type { AcaoDeMenu } from "../ui/MenuDeAcoes";
import { useCodexApi, type CodexApi, type Conhecimento } from "./conhecimento";

/** Todas sobem para o servidor, por usuário e campanha (0057 e 0058); o navegador é a cópia de trabalho. */
export type SecaoFixavel = "locais" | "personagens" | "organizacoes" | "documentos" | "itens" | "magias" | "monstros" | "encontros";
/** Seção de cada categoria de registro. Aventureiros não se fixam; só os NPCs. */
export const SECAO_DA_CATEGORIA: Record<string, SecaoFixavel | undefined> = { location: "locais", npc: "personagens", organization: "organizacoes", discovery: "documentos", item: "documentos", itens: "itens", magias: "magias", monstros: "monstros" };
const NOME: Record<SecaoFixavel, string> = { locais: "local", personagens: "NPC", organizacoes: "organização", documentos: "documento", itens: "item", magias: "magia", monstros: "criatura", encontros: "encontro" };
const MAX = 200, VAZIO: string[] = [];

const ouvintes = new Set<() => void>();
const cache = new Map<string, string[]>();
let versao = 0;
const assinar = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
const avisar = () => { versao++; ouvintes.forEach(f => f()); };
if (typeof window !== "undefined") window.addEventListener("storage", e => { if (e.key?.startsWith("compendio:fixados:v1:")) { cache.delete(e.key); avisar(); } });

const chaveDe = (uid: string, cid: string, secao: SecaoFixavel) => `compendio:fixados:v1:${uid}:${cid}:${secao}`;
function ler(k: string): string[] {
  const guardado = cache.get(k); if (guardado) return guardado;
  let v: string[] = [];
  try { const j = JSON.parse(localStorage.getItem(k) ?? "[]") as unknown; if (Array.isArray(j)) v = [...new Set(j.filter((x): x is string => typeof x === "string" && !!x && x.length <= 100))].slice(0, MAX); } catch { /* sem armazenamento: começa vazio */ }
  cache.set(k, v); return v;
}
function gravar(k: string, v: string[]) {
  cache.set(k, v);
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* a ordem vale só nesta sessão */ }
  avisar();
  agendarEnvio(k);
}

// ---- servidor (0057). O navegador continua sendo a cópia de trabalho: sem a migração ou sem rede nada muda para o usuário.
type Remoto = { uid: string; cid: string; api: CodexApi };
let remoto: Remoto | null = null;
const envios = new Map<string, ReturnType<typeof setTimeout>>();
/** Todas as seções sobem para o servidor (0057 aceita as três primeiras; 0058, as demais). Sem a 0058 as novas ficam só no navegador, sem erro. */
const SECOES: SecaoFixavel[] = ["locais", "personagens", "organizacoes", "documentos", "itens", "magias", "monstros", "encontros"];
const marcaDe = (uid: string, cid: string, s: SecaoFixavel) => `compendio:fixados:v1:sync:${uid}:${cid}:${s}`;
function agendarEnvio(k: string) {
  const r = remoto, secao = SECOES.find(s => r && k === chaveDe(r.uid, r.cid, s));
  if (!r || !secao || !r.api.fixadosGravar) return;
  clearTimeout(envios.get(k));
  envios.set(k, setTimeout(() => { envios.delete(k); void Promise.resolve(r.api.fixadosGravar!(r.cid, secao, ler(k))).catch(() => { /* fica no navegador; o próximo ajuste tenta de novo */ }); }, 300));
}
const igual = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
/** Traz a ordem do servidor. Seção ainda sem linha no servidor sobe com o que já existe neste navegador (migração única, sem perder nada). */
export async function sincronizarFixados(api: CodexApi, uid: string, cid: string): Promise<boolean> {
  if (uid === "anon" || !api.fixadosListar || !api.fixadosGravar) return false;
  const servidor = await api.fixadosListar(cid);
  if (!servidor) return false;
  let mudou = false;
  for (const s of SECOES) {
    const k = chaveDe(uid, cid, s), remota = servidor[s], local = ler(k);
    try {
      if (Array.isArray(remota)) {
        const v = [...new Set(remota.filter((x): x is string => typeof x === "string" && !!x && x.length <= 100))].slice(0, MAX);
        // primeira vez neste aparelho: os fixados guardados só aqui entram depois dos do servidor, sem repetir; depois disso o servidor manda
        const primeira = (() => { try { return !localStorage.getItem(marcaDe(uid, cid, s)); } catch { return false; } })();
        const final = primeira ? [...new Set([...v, ...local])].slice(0, MAX) : v;
        if (!igual(final, local)) { cache.set(k, final); try { localStorage.setItem(k, JSON.stringify(final)); } catch { /* só nesta sessão */ } mudou = true; }
        if (primeira) { if (!igual(final, v)) await api.fixadosGravar(cid, s, final); try { localStorage.setItem(marcaDe(uid, cid, s), "1"); } catch { /* tenta de novo depois */ } }
      } else if (local.length) { await api.fixadosGravar(cid, s, local); try { localStorage.setItem(marcaDe(uid, cid, s), "1"); } catch { /* idem */ } }
    } catch { /* seção que o servidor ainda não aceita (sem a 0058): continua só no navegador */ }
  }
  remoto = { uid, cid, api };
  if (mudou) avisar();
  return true;
}
/** Monta uma vez no aplicativo: sincroniza ao entrar na campanha e ao voltar para a aba. */
export function SincronizadorDeFixados() {
  const api = useCodexApi(), uid = useAuth().user?.id, cid = useCampaigns().active?.campaign.id;
  useEffect(() => {
    if (!api || !uid || !cid) return;
    let vivo = true, ultimo = 0;
    const rodar = () => { ultimo = Date.now(); void sincronizarFixados(api, uid, cid).catch(() => { /* segue com o navegador */ }); };
    const volta = () => { if (vivo && document.visibilityState === "visible" && Date.now() - ultimo > 30_000) rodar(); };
    rodar(); document.addEventListener("visibilitychange", volta);
    return () => { vivo = false; document.removeEventListener("visibilitychange", volta); if (remoto?.uid === uid && remoto.cid === cid) remoto = null; };
  }, [api, uid, cid]);
  return null;
}
const mover = (ids: string[], id: string, delta: number) => {
  const de = ids.indexOf(id), para = de + delta;
  if (de < 0 || para < 0 || para >= ids.length) return ids;
  const novo = [...ids]; novo.splice(para, 0, novo.splice(de, 1)[0]); return novo;
};

function useDono() {
  const uid = useAuth().user?.id ?? "anon", cid = useCampaigns().active?.campaign.id;
  useSyncExternalStore(assinar, () => versao);
  return { uid, cid };
}

/** Os fixados de uma seção. Sem seção (categoria que não fixa), a lista é sempre vazia. */
export function useFixados(secao?: SecaoFixavel) {
  const { uid, cid } = useDono();
  const k = secao && cid ? chaveDe(uid, cid, secao) : "", ids = k ? ler(k) : VAZIO;
  return useMemo(() => ({
    ids, ehFixo: (id: string) => ids.includes(id),
    alternar: (id: string) => { if (k) gravar(k, ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id].slice(-MAX)); },
    mover: (id: string, delta: number) => { if (k) gravar(k, mover(ids, id, delta)); },
    reordenar: (de: string, para: string) => {
      const a = ids.indexOf(de), b = ids.indexOf(para);
      if (!k || a < 0 || b < 0 || a === b) return;
      const novo = [...ids]; novo.splice(b, 0, novo.splice(a, 1)[0]); gravar(k, novo);
    },
    /** Só os registros que a tela recebeu, na ordem em que foram fixados. */
    ordenar: <T extends { id: string }>(rows: readonly T[]) => ids.flatMap(id => rows.find(r => r.id === id) ?? []),
  }), [ids, k]);
}

/** Diz se uma linha (de qualquer categoria) está fixada; o cartão usa para mostrar o alfinete. */
export function useEhFixado() {
  const { uid, cid } = useDono();
  return (r: { id: string; category: string }) => { const s = SECAO_DA_CATEGORIA[r.category]; return !!s && !!cid && ler(chaveDe(uid, cid, s)).includes(r.id); };
}

/** Fixar, desafixar e reordenar no menu de reticências, para qualquer perfil. */
export function useAcoesDeFixar() {
  const { uid, cid } = useDono();
  return (e?: Pick<Conhecimento, "id" | "category"> & { registered?: boolean }): AcaoDeMenu[] => {
    const secao = e && e.registered !== false ? SECAO_DA_CATEGORIA[e.category] : undefined;
    return e && secao && cid ? acoesDa(chaveDe(uid, cid, secao), e.id, NOME[secao]) : [];
  };
}
/** O mesmo menu para uma seção escolhida (encontros, que não são registros do Compêndio). */
export function useAcoesDeFixarSecao() {
  const { uid, cid } = useDono();
  return (secao: SecaoFixavel, id: string): AcaoDeMenu[] => cid ? acoesDa(chaveDe(uid, cid, secao), id, NOME[secao]) : [];
}
function acoesDa(k: string, id: string, nome: string): AcaoDeMenu[] {
  const ids = ler(k), pos = ids.indexOf(id);
  if (pos < 0) return [{ rotulo: `Fixar ${nome}`, icone: Pin, acao: () => gravar(k, [...ids, id].slice(-MAX)) }];
  return [
    { rotulo: `Desafixar ${nome}`, icone: PinOff, acao: () => gravar(k, ids.filter(x => x !== id)) },
    ...(pos > 0 ? [{ rotulo: "Mover fixado para cima", icone: ArrowUp, acao: () => gravar(k, mover(ids, id, -1)) }] : []),
    ...(pos < ids.length - 1 ? [{ rotulo: "Mover fixado para baixo", icone: ArrowDown, acao: () => gravar(k, mover(ids, id, 1)) }] : []),
  ];
}

export type ItemFixado = { id: string; nome: string; icone?: LucideIcon; atual?: boolean; aoClicar: (e: MouseEvent<HTMLButtonElement>) => void; aoMeio?: (e: MouseEvent<HTMLButtonElement>) => void; aoDireito?: (e: MouseEvent<HTMLButtonElement>) => void };
/** Lista lateral de fixados, com alça para arrastar e setas para mudar a ordem (as setas servem ao teclado e ao toque). */
export function ListaDeFixados({ itens, rotulo = "Fixados", mover, reordenar }: { itens: ItemFixado[]; rotulo?: string; mover: (id: string, delta: number) => void; reordenar: (de: string, para: string) => void }) {
  const solto = (e: DragEvent<HTMLLIElement>, para: string) => { e.preventDefault(); const de = e.dataTransfer.getData("text/plain"); if (de) reordenar(de, para); };
  return <ul className="explorador-nomes lista-fixados" aria-label={rotulo}>{itens.map((x, i) => {
    const Icone = x.icone;
    return <li key={x.id} draggable onDragStart={e => { e.dataTransfer.setData("text/plain", x.id); e.dataTransfer.effectAllowed = "move"; }} onDragOver={e => e.preventDefault()} onDrop={e => solto(e, x.id)}>
      <button type="button" aria-label={`Fixado: ${x.nome}`} aria-current={x.atual ? "true" : undefined} onClick={x.aoClicar} onAuxClick={x.aoMeio} onContextMenu={x.aoDireito}>{Icone && <Icone size={14} aria-hidden="true"/>}<span>{x.nome}</span></button>
      {itens.length > 1 && <span className="fixado-ordem">
        <button type="button" aria-label={`Mover ${x.nome} para cima`} disabled={i === 0} onClick={() => mover(x.id, -1)}><ArrowUp size={12} aria-hidden="true"/></button>
        <button type="button" aria-label={`Mover ${x.nome} para baixo`} disabled={i === itens.length - 1} onClick={() => mover(x.id, 1)}><ArrowDown size={12} aria-hidden="true"/></button>
      </span>}
    </li>;
  })}</ul>;
}
