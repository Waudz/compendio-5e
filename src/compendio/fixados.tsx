// Registros fixados: um atalho por usuário e por campanha, igual em Locais, Personagens (NPCs) e Organizações.
// Fixar só guarda a ordem dos atalhos neste navegador; nenhum atributo, vínculo ou conhecimento do registro muda, e o que o
// usuário não pode ver nunca chega à lista (ela é filtrada pelos registros que a própria tela já recebeu).
import { ArrowDown, ArrowUp, Pin, PinOff, type LucideIcon } from "lucide-react";
import { useMemo, useSyncExternalStore, type DragEvent, type MouseEvent } from "react";
import { useAuth } from "../AuthContext";
import { useCampaigns } from "../CampaignsContext";
import type { AcaoDeMenu } from "../ui/MenuDeAcoes";
import type { Conhecimento } from "./conhecimento";

export type SecaoFixavel = "locais" | "personagens" | "organizacoes";
/** Seção de cada categoria de registro. Aventureiros não se fixam; só os NPCs. */
export const SECAO_DA_CATEGORIA: Record<string, SecaoFixavel | undefined> = { location: "locais", npc: "personagens", organization: "organizacoes" };
const NOME: Record<SecaoFixavel, string> = { locais: "local", personagens: "NPC", organizacoes: "organização" };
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
    if (!e || !secao || !cid) return [];
    const k = chaveDe(uid, cid, secao), ids = ler(k), pos = ids.indexOf(e.id), nome = NOME[secao];
    if (pos < 0) return [{ rotulo: `Fixar ${nome}`, icone: Pin, acao: () => gravar(k, [...ids, e.id].slice(-MAX)) }];
    return [
      { rotulo: `Desafixar ${nome}`, icone: PinOff, acao: () => gravar(k, ids.filter(x => x !== e.id)) },
      ...(pos > 0 ? [{ rotulo: "Mover fixado para cima", icone: ArrowUp, acao: () => gravar(k, mover(ids, e.id, -1)) }] : []),
      ...(pos < ids.length - 1 ? [{ rotulo: "Mover fixado para baixo", icone: ArrowDown, acao: () => gravar(k, mover(ids, e.id, 1)) }] : []),
    ];
  };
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
