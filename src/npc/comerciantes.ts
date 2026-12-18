// Comerciante é derivado: NPC que é dono de um estoque à venda (armazenamento "estoque"). Só o mestre lê os armazenamentos.
import { aoVoltarParaAJanela } from "../ui/aoVoltarParaAJanela";
import { useEffect, useState } from "react";
import { useCampaigns } from "../CampaignsContext";
import { EVENTO_CODEX, useCodexApi } from "../compendio/conhecimento";

const VAZIO: ReadonlySet<string> = new Set();
/** Ids dos NPCs que têm um comércio. Vazio para quem não é mestre ou enquanto não carregou. */
export function useComerciantes(ativo: boolean): ReadonlySet<string> {
  const api = useCodexApi(), cid = useCampaigns().active?.campaign.id;
  const [ids, setIds] = useState<ReadonlySet<string>>(VAZIO);
  useEffect(() => {
    if (!ativo || !cid || !api?.todosOsDepositos) { setIds(VAZIO); return; }
    let vivo = true;
    const ler = () => void api.todosOsDepositos!(cid).then(l => { if (vivo) setIds(new Set(l.filter(d => d.kind === "estoque" && d.noteId).map(d => d.noteId as string))); }, () => {});
    ler();
    const semFoco = aoVoltarParaAJanela(ler); window.addEventListener(EVENTO_CODEX, ler);
    return () => { vivo = false; semFoco(); window.removeEventListener(EVENTO_CODEX, ler); };
  }, [api, cid, ativo]);
  return ids;
}
