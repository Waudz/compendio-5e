// Receitas da campanha na nuvem (migração 0109). Só o mestre; sem nuvem ou sem a tabela, o recurso fica desligado.
import { useCallback, useMemo } from "react";
import type { ApisNuvem } from "./nuvem";
import type { Receita, Receitas } from "./receitas";
import { useLinhaRemota } from "./useLinhaRemota";

export function useReceitas(userId: string | null, campaignId: string | null, podeGerenciar: boolean, nuvem: ApisNuvem | null) {
  const ativo = !!(userId && campaignId && podeGerenciar), api = ativo && nuvem ? nuvem.receitas ?? null : null;
  const remoto = useLinhaRemota<Receitas>({ api, campaignId: api ? campaignId : null, vazio: () => ({}), chaveBackup: api ? `compendio5e:receitas-nuvem:${userId}:${campaignId}` : null });
  const { alterar, carga, sync } = remoto, pronto = carga.status === "pronto", valor = carga.status === "pronto" ? carga.valor : undefined, receitas = useMemo<Receitas>(() => valor ?? {}, [valor]);
  const salvar = useCallback((r: Receita) => { if (pronto) alterar((a: Receitas) => ({ ...a, [r.id]: r })); }, [pronto, alterar]);
  const remover = useCallback((id: string) => { if (pronto) alterar((a: Receitas) => { const n = { ...a }; delete n[id]; return n; }); }, [pronto, alterar]);
  return useMemo(() => ({ receitas, pronto, carregando: !!api && carga.status === "carregando", sync, salvar, remover }), [receitas, pronto, api, carga.status, sync, salvar, remover]);
}
