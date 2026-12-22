// Procura de itens por local (0104): onde o item está agora (servidor) e quem pode soltá-lo (tabelas de loot das criaturas). Funções puras.
import type { LinhaDaTabela, TabelasDeLoot } from "./lootTabela";

export type Achado = { tipo: "comercio" | "recipiente" | "npc" | "personagem"; id: string; nome: string; quantidade: number; dono?: string | null; local?: string | null; localId?: string | null; preco?: { v: number; u: string } | null; /** Comércio com estoque ilimitado deste item. */ ilimitado?: boolean };
export const TITULO_DO_GRUPO: Record<Achado["tipo"], string> = { comercio: "À venda", recipiente: "Em recipientes", npc: "Com NPCs", personagem: "Com personagens" };
export const ORDEM_DOS_GRUPOS: Achado["tipo"][] = ["comercio", "recipiente", "npc", "personagem"];

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : undefined);
/** Leitura defensiva da resposta do servidor. */
export function lerAchados(v: unknown): Achado[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((x): Achado[] => {
    if (!x || typeof x !== "object") return [];
    const o = x as Record<string, unknown>, tipo = o.tipo, quantidade = typeof o.quantidade === "number" && Number.isFinite(o.quantidade) ? o.quantidade : 0;
    if (typeof tipo !== "string" || !ORDEM_DOS_GRUPOS.includes(tipo as Achado["tipo"]) || typeof o.id !== "string") return [];
    const p = o.preco as { v?: unknown; u?: unknown } | null | undefined;
    return [{ tipo: tipo as Achado["tipo"], id: o.id, nome: texto(o.nome, 120) || "Sem nome", quantidade, dono: texto(o.dono, 120) ?? null, local: texto(o.local, 120) ?? null, localId: texto(o.localId, 60) ?? null,
      ilimitado: o.ilimitado === true, preco: p && typeof p.v === "number" && typeof p.u === "string" ? { v: p.v, u: p.u } : null }];
  });
}
/** Quantidade em palavras: ilimitado, "Sem estoque" (comércio com 0 não está à venda) ou o número de unidades. */
export function textoDaQuantidade(a: Pick<Achado, "tipo" | "quantidade" | "ilimitado">): string {
  if (a.ilimitado) return "Ilimitado";
  if (a.quantidade === 0) return a.tipo === "comercio" ? "Sem estoque" : "0 unidades";
  return `${a.quantidade.toLocaleString("pt-BR")} ${a.quantidade === 1 ? "unidade" : "unidades"}`;
}
export function agruparAchados(achados: readonly Achado[]) {
  return ORDEM_DOS_GRUPOS.map(tipo => ({ tipo, titulo: TITULO_DO_GRUPO[tipo], itens: achados.filter(a => a.tipo === tipo).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")) })).filter(g => g.itens.length);
}

export type Fonte = { monstroId: string; nome: string; chance: number; quantidade: string };
/** Criaturas cuja tabela de loot inclui o item (por id ou, nas linhas avulsas, pelo nome que corresponde ao item). */
export function criaturasQueSoltam(tabelas: TabelasDeLoot, itemId: string, nomes: ReadonlyMap<string, string>, idPorNome: (nome: string) => string | undefined): Fonte[] {
  const fontes: Fonte[] = [];
  for (const [monstroId, linhas] of Object.entries(tabelas)) {
    const l = (linhas as LinhaDaTabela[]).find(x => !x.moeda && (x.itemId ? x.itemId === itemId : idPorNome(x.nome) === itemId));
    if (l) fontes.push({ monstroId, nome: nomes.get(monstroId) ?? monstroId, chance: l.chance, quantidade: l.quantidade });
  }
  return fontes.sort((a, b) => b.chance - a.chance || a.nome.localeCompare(b.nome, "pt-BR"));
}
