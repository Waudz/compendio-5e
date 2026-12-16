// Tabelas de loot por criatura da campanha: nuvem (migração 0090) ou, sem nuvem, neste aparelho. Só o mestre.
// Enquanto não carregam (ou se o servidor ainda não tem a tabela), valem os exemplos que vêm no app e a edição fica desligada.
import { useCallback, useMemo } from "react";
import { useArmazenado } from "./CombateCompartilhado";
import { lerTabelas, tabelaDaCriatura, TABELAS_PADRAO, type LinhaDaTabela, type TabelasDeLoot } from "./lootTabela";
import type { ApisNuvem } from "./nuvem";
import { useLinhaRemota } from "./useLinhaRemota";

const chaveLocal = (userId: string, campaignId: string) => `compendio5e:tabelas-de-loot:${userId}:${campaignId}`;
export function useTabelasDeLoot(userId: string | null, campaignId: string | null, podeGerenciar: boolean, nuvem: ApisNuvem | null) {
  const ativo = !!(userId && campaignId && podeGerenciar);
  const api = ativo && nuvem ? nuvem.tabelasDeLoot ?? null : null;
  const local = useArmazenado<TabelasDeLoot>(ativo && !nuvem ? chaveLocal(userId!, campaignId!) : null, bruto => lerTabelas(bruto ? JSON.parse(bruto) : {}));
  const remoto = useLinhaRemota<TabelasDeLoot>({ api, campaignId: api ? campaignId : null, vazio: () => ({}), chaveBackup: api ? `compendio5e:tabelas-de-loot-nuvem:${userId}:${campaignId}` : null });
  const pronto = nuvem ? (api ? remoto.carga.status === "pronto" : false) : local.estado.status === "pronto";
  const gravadas: TabelasDeLoot = (nuvem ? (remoto.carga.status === "pronto" ? remoto.carga.valor : undefined) : local.estado.status === "pronto" ? local.estado.valor : undefined) ?? {};
  const aplicar = nuvem ? remoto.alterar : local.alterar;
  /** Tabela em vigor: a da campanha (mesmo vazia, se o mestre limpou) ou o exemplo do app. */
  const doMonstro = useCallback((monstroId: string | undefined): LinhaDaTabela[] | undefined => tabelaDaCriatura(monstroId, gravadas), [gravadas]);
  const salvar = useCallback((monstroId: string, linhas: LinhaDaTabela[]) => {
    if (!pronto) return;
    aplicar((atual: TabelasDeLoot) => { const novo = { ...atual }; if (linhas.length || TABELAS_PADRAO[monstroId]) novo[monstroId] = linhas; else delete novo[monstroId]; return novo; });
  }, [aplicar, pronto]);
  return useMemo(() => ({ doMonstro, salvar, pronto, vazia: (id: string) => id in gravadas }), [doMonstro, salvar, pronto, gravadas]);
}
