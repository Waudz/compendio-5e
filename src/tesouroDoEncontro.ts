// Seleção de origens para distribuir várias de uma vez, na própria página do encontro.
import { createContext } from "react";
import type { LinhaLoot } from "./loot";

export type SelecaoDeOrigens = { selecionando: boolean; marcadas: ReadonlySet<string>; alternar: (chave: string) => void; definir: (chaves: readonly string[], marcar: boolean) => void };
export const OrigensContext = createContext<SelecaoDeOrigens>({ selecionando: false, marcadas: new Set(), alternar: () => {}, definir: () => {} });
/** Pede a janela de distribuição para as origens dadas (`r:`, `s:`, `c:`, `g`), antes, durante ou depois do combate. */
export const DistribuirContext = createContext<((chaves: readonly string[]) => void) | undefined>(undefined);
export const chaveDaOrigem = (l: LinhaLoot) => (l.origem.tipo === "criatura" ? `c:${l.origem.criaturaId}` : l.origem.tipo === "recipiente" ? `r:${l.origem.recipienteId}` : l.origem.armazenamentoId ? `s:${l.origem.armazenamentoId}` : "g");

export function nomeDaOrigem(enc: { atual?: { criaturas: readonly { id: string; nome: string }[] }; recipientes?: readonly { id: string; nome: string }[] }, l: LinhaLoot): string {
  const o = l.origem;
  if (o.tipo === "criatura") return enc.atual?.criaturas.find(c => c.id === o.criaturaId)?.nome ?? "Criatura";
  if (o.tipo === "recipiente") return enc.recipientes?.find(r => r.id === o.recipienteId)?.nome ?? "Recipiente removido";
  return o.armazenamentoId && o.nome ? o.nome : "Tesouro geral";
}
