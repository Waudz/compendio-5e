import type { SupabaseClient } from "@supabase/supabase-js";
import { lerTabelas, type TabelasDeLoot } from "./lootTabela";
import type { ApiLinha, ResultadoLinha } from "./linhaRemota";

/** Adaptador da tabela `campaign_loot_tables` (migração 0090). Uma linha por campanha, só o mestre (RLS); mesma gravação otimista por versão dos encontros. */
const falha = (tipo: "conflito" | "permissao" | "indisponivel" | "invalido", mensagem: string): ResultadoLinha<TabelasDeLoot> => ({ ok: false, tipo, mensagem });
const erro = (e: { code?: string; message?: string }): ResultadoLinha<TabelasDeLoot> =>
  e.code === "42501" || /permission denied|row-level security/i.test(e.message ?? "")
    ? falha("permissao", "Apenas o mestre desta campanha pode acessar as tabelas de loot.") : falha("indisponivel", "Não foi possível acessar as tabelas de loot no servidor.");

export function criarApiTabelasDeLoot(client: SupabaseClient): ApiLinha<TabelasDeLoot> {
  return {
    async carregar(campaignId) {
      try {
        const { data, error: e } = await client.from("campaign_loot_tables").select("state,version").eq("campaign_id", campaignId).maybeSingle();
        if (e) return erro(e);
        if (!data) return { ok: true, data: { valor: {}, versao: 0 } };
        return { ok: true, data: { valor: lerTabelas(data.state), versao: Number(data.version) } };
      } catch { return falha("indisponivel", "Não foi possível carregar as tabelas de loot."); }
    },
    async salvar(campaignId, valor, versaoEsperada) {
      if (!Number.isSafeInteger(versaoEsperada) || versaoEsperada < 0 || versaoEsperada >= Number.MAX_SAFE_INTEGER) return falha("invalido", "Versão esperada inválida.");
      const tabelas = lerTabelas(valor), state = { tabelas };
      try {
        if (versaoEsperada === 0) {
          const { data, error: e } = await client.from("campaign_loot_tables").insert({ campaign_id: campaignId, state, version: 1 }).select("version").maybeSingle();
          if (e?.code === "23505") return falha("conflito", "As tabelas foram criadas em outra sessão. Recarregue.");
          if (e) return erro(e);
          if (!data) return falha("permissao", "O servidor não confirmou a gravação.");
          return { ok: true, data: { valor: tabelas, versao: Number(data.version) } };
        }
        const { data, error: e } = await client.from("campaign_loot_tables").update({ state, version: versaoEsperada + 1 }).eq("campaign_id", campaignId).eq("version", versaoEsperada).select("version").maybeSingle();
        if (e) return erro(e);
        if (!data) return falha("conflito", "As tabelas mudaram em outra sessão. Recarregue antes de salvar.");
        return { ok: true, data: { valor: tabelas, versao: Number(data.version) } };
      } catch { return falha("indisponivel", "Não foi possível confirmar a gravação no servidor."); }
    },
  };
}
