// Ordem e visibilidade das listas da lateral (Aventureiros, Companheiros, Comerciantes, vínculos…), guardadas neste aparelho por campanha.
import { useState } from "react";
import { useAuth } from "../AuthContext";
import { useCampaigns } from "../CampaignsContext";

type Guardado = { ordem: string[]; ocultas: string[] };
const VAZIO: Guardado = { ordem: [], ocultas: [] };

export function useOrdemDasListas(escopo: string) {
  const uid = useAuth().user?.id ?? "anon", cid = useCampaigns().active?.campaign.id, chave = `compendio:ordem-listas:v1:${uid}:${cid}:${escopo}`;
  const ler = (): Guardado => {
    try {
      const j = JSON.parse(localStorage.getItem(chave) ?? "null") as Partial<Guardado> | null;
      return j && Array.isArray(j.ordem) && Array.isArray(j.ocultas) ? { ordem: j.ordem.filter(x => typeof x === "string"), ocultas: j.ocultas.filter(x => typeof x === "string") } : VAZIO;
    } catch { return VAZIO; }
  };
  const [estado, setEstado] = useState<{ chave: string; v: Guardado }>(() => ({ chave, v: ler() }));
  const atual = estado.chave === chave ? estado.v : ler();
  if (estado.chave !== chave) setEstado({ chave, v: atual });
  const gravar = (v: Guardado) => { try { localStorage.setItem(chave, JSON.stringify(v)); } catch { /* vale só nesta sessão */ } setEstado({ chave, v }); };
  /** A ordem salva vale para o que ela conhece; o que é novo entra na posição padrão, no fim. */
  const ordenar = <T extends { id: string }>(padrao: T[]): T[] => {
    const por = new Map(padrao.map(x => [x.id, x])), salvos = atual.ordem.filter(id => por.has(id));
    return [...salvos.map(id => por.get(id)!), ...padrao.filter(x => !salvos.includes(x.id))];
  };
  const mover = (visiveis: string[], id: string, delta: number) => {
    const ids = [...visiveis], de = ids.indexOf(id), para = de + delta;
    if (de < 0 || para < 0 || para >= ids.length) return;
    ids.splice(para, 0, ids.splice(de, 1)[0]);
    gravar({ ...atual, ordem: [...ids, ...atual.ordem.filter(x => !ids.includes(x))] });
  };
  return {
    ordenar, mover,
    oculta: (id: string) => atual.ocultas.includes(id),
    quantasOcultas: (ids: string[]) => ids.filter(id => atual.ocultas.includes(id)).length,
    ocultar: (id: string) => gravar({ ...atual, ocultas: [...new Set([...atual.ocultas, id])] }),
    mostrarTodas: () => gravar({ ...atual, ocultas: [] }),
    restaurar: () => gravar(VAZIO),
  };
}
