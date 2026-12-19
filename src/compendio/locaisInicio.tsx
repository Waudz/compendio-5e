// Locais em destaque no Início (0088): o mestre escolhe e todos veem. Sem a migração (ou sem o servidor), `ids` é null e o Início usa os fixados de cada um.
import { useEffect, useSyncExternalStore } from "react";
import { Home } from "lucide-react";
import { useCampaigns } from "../CampaignsContext";
import type { AcaoDeMenu } from "../ui/MenuDeAcoes";
import { useCodexApi } from "./conhecimento";

const MAX = 12;
const dados = new Map<string, string[] | null>();
const ouvintes = new Set<() => void>();
let versao = 0;
const assinar = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
const mudou = () => { versao++; ouvintes.forEach(f => f()); };

export function useLocaisDoInicio() {
  const api = useCodexApi(), cid = useCampaigns().active?.campaign.id;
  useSyncExternalStore(assinar, () => versao);
  useEffect(() => {
    if (!api?.locaisDoInicio || !cid) return;
    let vivo = true;
    void api.locaisDoInicio(cid).then(v => { if (vivo) { dados.set(cid, v); mudou(); } }, () => { /* sem servidor: segue com os fixados */ if (vivo) { dados.set(cid, null); mudou(); } });
    return () => { vivo = false; };
  }, [api, cid]);
  const ids = cid ? dados.get(cid) ?? null : null;
  const alternar = (id: string) => {
    if (!api?.locaisDoInicioGravar || !cid || ids === null) return;
    const antes = ids, depois = antes.includes(id) ? antes.filter(x => x !== id) : [...antes, id].slice(-MAX);
    dados.set(cid, depois); mudou();
    void api.locaisDoInicioGravar(cid, depois).catch(() => { dados.set(cid, antes); mudou(); });
  };
  return { ids, alternar, esperando: !!api?.locaisDoInicio && !!cid && !dados.has(cid), podeEscolher: !!api?.locaisDoInicioGravar && ids !== null };
}

/** "Mostrar no Início" no menu do local, só para o mestre e só quando o servidor sabe guardar a lista. */
export function useAcaoDoInicio() {
  const { ids, alternar, podeEscolher } = useLocaisDoInicio();
  return (id?: string, categoria?: string): AcaoDeMenu[] => !podeEscolher || !id || categoria !== "location" || !ids ? []
    : [{ rotulo: ids.includes(id) ? "Tirar do Início" : "Mostrar no Início", icone: Home, acao: () => alternar(id) }];
}
