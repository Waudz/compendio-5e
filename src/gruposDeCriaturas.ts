// Agrupamento só visual: criaturas iguais aparecem juntas; cada uma continua com os próprios dados.
import type { ParticipanteEncontro } from "./combate";

export const nomeSemNumero = (nome: string) => nome.replace(/ \d+$/, "");
export type GrupoDeCriaturas = { chave: string; nome: string; membros: ParticipanteEncontro[]; total: number };
export function agruparCriaturas(lista: readonly ParticipanteEncontro[]): GrupoDeCriaturas[] {
  const grupos = new Map<string, GrupoDeCriaturas>();
  for (const p of lista) {
    const nome = nomeSemNumero(p.nome), chave = p.ref && p.ref.tipo !== "monstro" ? p.id : `${p.ref?.id ?? ""}|${nome}`;
    const g = grupos.get(chave) ?? { chave, nome, membros: [], total: 0 };
    g.membros.push(p); g.total += p.quantidade; grupos.set(chave, g);
  }
  return [...grupos.values()];
}
export const resumoDeCriaturas = (lista: readonly ParticipanteEncontro[]) => agruparCriaturas(lista).map(g => `${g.total}× ${g.total > 1 ? g.nome : g.membros[0].nome}`).join(", ");
