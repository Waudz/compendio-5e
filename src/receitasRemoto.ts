import type { SupabaseClient } from "@supabase/supabase-js";
import { lerReceitas, type Receitas } from "./receitas";
import type { ApiLinha, ResultadoLinha } from "./linhaRemota";

/** Adaptador da tabela `campaign_recipes` (migração 0103). Uma linha por campanha, só o mestre (RLS); gravação otimista por versão, como o loot. */
const falha = (tipo: "conflito" | "permissao" | "indisponivel" | "invalido", mensagem: string): ResultadoLinha<Receitas> => ({ ok: false, tipo, mensagem });
const erro = (e: { code?: string; message?: string }): ResultadoLinha<Receitas> =>
  e.code === "42501" || /permission denied|row-level security/i.test(e.message ?? "")
    ? falha("permissao", "Apenas o mestre desta campanha pode acessar as receitas.") : falha("indisponivel", "Não foi possível acessar as receitas no servidor.");

export function criarApiReceitas(client: SupabaseClient): ApiLinha<Receitas> {
  return {
    async carregar(campaignId) {
      try {
        const { data, error: e } = await client.from("campaign_recipes").select("state,version").eq("campaign_id", campaignId).maybeSingle();
        if (e) return erro(e);
        if (!data) return { ok: true, data: { valor: {}, versao: 0 } };
        return { ok: true, data: { valor: lerReceitas(data.state), versao: Number(data.version) } };
      } catch { return falha("indisponivel", "Não foi possível carregar as receitas."); }
    },
    async salvar(campaignId, valor, versaoEsperada) {
      if (!Number.isSafeInteger(versaoEsperada) || versaoEsperada < 0 || versaoEsperada >= Number.MAX_SAFE_INTEGER) return falha("invalido", "Versão esperada inválida.");
      const receitas = lerReceitas(valor), state = { receitas };
      try {
        if (versaoEsperada === 0) {
          const { data, error: e } = await client.from("campaign_recipes").insert({ campaign_id: campaignId, state, version: 1 }).select("version").maybeSingle();
          if (e?.code === "23505") return falha("conflito", "As receitas foram criadas em outra sessão. Recarregue.");
          if (e) return erro(e);
          if (!data) return falha("permissao", "O servidor não confirmou a gravação.");
          return { ok: true, data: { valor: receitas, versao: Number(data.version) } };
        }
        const { data, error: e } = await client.from("campaign_recipes").update({ state, version: versaoEsperada + 1 }).eq("campaign_id", campaignId).eq("version", versaoEsperada).select("version").maybeSingle();
        if (e) return erro(e);
        if (!data) return falha("conflito", "As receitas mudaram em outra sessão. Recarregue antes de salvar.");
        return { ok: true, data: { valor: receitas, versao: Number(data.version) } };
      } catch { return falha("indisponivel", "Não foi possível confirmar a gravação no servidor."); }
    },
  };
}
