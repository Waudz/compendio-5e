/** Quais seções das laterais e das páginas estão abertas: lembrado por usuário, campanha e explorador. Nada vai ao servidor. */
import { useState } from "react";
import { useAuth } from "../AuthContext";
import { useCampaigns } from "../CampaignsContext";

export function useSecoesAbertas(escopo: string) {
  const uid = useAuth().user?.id ?? "anon", cid = useCampaigns().active?.campaign.id, chave = `compendio:secoes-abertas:v1:${uid}:${cid}:${escopo}`;
  const ler = (): Record<string, boolean> => {
    try {
      const j = JSON.parse(localStorage.getItem(chave) ?? "null") as unknown;
      if (j && typeof j === "object" && !Array.isArray(j)) return j as Record<string, boolean>;
      // formato antigo dos grupos de NPCs: só a lista dos abertos
      const antigo = escopo === "personagens" ? JSON.parse(localStorage.getItem(`compendio:grupos-abertos:v1:${uid}:${cid}`) ?? "[]") as unknown : [];
      return Array.isArray(antigo) ? Object.fromEntries(antigo.filter((x): x is string => typeof x === "string").map(x => [x, true])) : {};
    } catch { return {}; }
  };
  const [estado, setEstado] = useState<{ chave: string; v: Record<string, boolean> }>(() => ({ chave, v: ler() }));
  const atual = estado.chave === chave ? estado.v : ler();
  if (estado.chave !== chave) setEstado({ chave, v: atual });
  const aberta = (id: string, padrao = false) => id in atual ? atual[id] : padrao;
  const alternar = (id: string, padrao = false) => setEstado(s => {
    const base = s.chave === chave ? s.v : atual, v = { ...base, [id]: !(id in base ? base[id] : padrao) };
    try { localStorage.setItem(chave, JSON.stringify(v)); } catch { /* vale só nesta sessão */ }
    return { chave, v };
  });
  const definir = (id: string, valor: boolean) => setEstado(s => {
    const base = s.chave === chave ? s.v : atual, v = { ...base, [id]: valor };
    try { localStorage.setItem(chave, JSON.stringify(v)); } catch { /* só nesta sessão */ }
    return { chave, v };
  });
  return { aberta, alternar, definir };
}
