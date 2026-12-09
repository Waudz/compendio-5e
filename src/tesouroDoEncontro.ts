// Seleção de origens para distribuir várias de uma vez, na própria página do encontro.
import { createContext } from "react";
import type { Encontro } from "./combate";
import { estadoObtencao, restante, type LinhaLoot } from "./loot";

export type SelecaoDeOrigens = { selecionando: boolean; marcadas: ReadonlySet<string>; alternar: (chave: string) => void; definir: (chaves: readonly string[], marcar: boolean) => void;
  /** Origens que não podem ser distribuídas agora, com a razão (aparecem desabilitadas no modo de seleção). */ indisponiveis: ReadonlyMap<string, string> };
export const OrigensContext = createContext<SelecaoDeOrigens>({ selecionando: false, marcadas: new Set(), alternar: () => {}, definir: () => {}, indisponiveis: new Map() });

/** Por que uma origem não pode ser distribuída agora (obtenção pendente ou sem sucesso, criatura viva, já distribuída ou vazia). */
export function motivoIndisponivel(enc: Encontro, linhas: readonly LinhaLoot[]): string {
  if (!linhas.length) return "Sem tesouro";
  if (linhas.every(l => restante(l) <= 0)) return "Tudo distribuído";
  const obt = linhas.filter(l => restante(l) > 0).map(l => estadoObtencao(enc, l));
  if (obt.includes("aguardando")) return "Aguardando teste de obtenção";
  if (obt.includes("nao_obtido")) return "Obtenção sem sucesso";
  return "Criatura viva";
}
/** Origens do encontro (criaturas, recipientes, vinculados e tesouro geral) que não estão disponíveis, com a razão. */
export function origensIndisponiveis(enc: Encontro, linhas: readonly LinhaLoot[], disponiveis: ReadonlySet<string>): Map<string, string> {
  const chaves = ["g", ...(enc.atual?.criaturas ?? []).map(c => `c:${c.id}`), ...(enc.recipientes ?? []).map(r => `r:${r.id}`), ...(enc.armazenamentos ?? []).map(s => `s:${s}`)];
  const m = new Map<string, string>();
  for (const k of chaves) if (!disponiveis.has(k)) m.set(k, motivoIndisponivel(enc, linhas.filter(l => chaveDaOrigem(l) === k)));
  return m;
}
/** Pede a janela de distribuição para as origens dadas (`r:`, `s:`, `c:`, `g`), antes, durante ou depois do combate. */
export const DistribuirContext = createContext<((chaves: readonly string[]) => void) | undefined>(undefined);
export const chaveDaOrigem = (l: LinhaLoot) => (l.origem.tipo === "criatura" ? `c:${l.origem.criaturaId}` : l.origem.tipo === "recipiente" ? `r:${l.origem.recipienteId}` : l.origem.armazenamentoId ? `s:${l.origem.armazenamentoId}` : "g");

export function nomeDaOrigem(enc: { atual?: { criaturas: readonly { id: string; nome: string }[] }; recipientes?: readonly { id: string; nome: string }[] }, l: LinhaLoot): string {
  const o = l.origem;
  if (o.tipo === "criatura") return enc.atual?.criaturas.find(c => c.id === o.criaturaId)?.nome ?? "Criatura";
  if (o.tipo === "recipiente") return enc.recipientes?.find(r => r.id === o.recipienteId)?.nome ?? "Recipiente removido";
  return o.armazenamentoId && o.nome ? o.nome : "Tesouro geral";
}
