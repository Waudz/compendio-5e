// NPCs companheiros (0092): o jogador não recebe o campo `companion` do NPC, então a lista vem de uma função própria do servidor.
// Sem a migração (ou sem servidor) `ids` é null e vale só o campo do próprio registro, como antes.
import { useEffect, useSyncExternalStore } from "react";
import { useCampaigns } from "../CampaignsContext";
import { useCodexApi } from "./conhecimento";

const dados = new Map<string, ReadonlySet<string> | null>();
const ouvintes = new Set<() => void>();
let versao = 0;
const assinar = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };

export function useCompanheirosDoGrupo(): ReadonlySet<string> | null {
  const api = useCodexApi(), cid = useCampaigns().active?.campaign.id;
  useSyncExternalStore(assinar, () => versao);
  useEffect(() => {
    if (!api?.companheirosDoGrupo || !cid) return;
    let vivo = true;
    void api.companheirosDoGrupo(cid).then(v => { if (vivo) { dados.set(cid, v ? new Set(v) : null); versao++; ouvintes.forEach(f => f()); } }, () => { /* sem servidor: segue só com o campo do registro */ });
    return () => { vivo = false; };
  }, [api, cid]);
  return cid ? dados.get(cid) ?? null : null;
}
