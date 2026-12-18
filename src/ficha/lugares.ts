// Naturalidade e residência de um personagem de jogador. Com a 0024, a fonte de verdade são os vínculos do Compêndio (visíveis também na
// página do local); a ficha guarda o texto (o nome do local escolhido). Sem a 0024, valem os campos da própria ficha, como antes.
import { aoVoltarParaAJanela } from "../ui/aoVoltarParaAJanela";
import { useCallback, useEffect, useState } from "react";
import { useCampaigns } from "../CampaignsContext";
import { avisarConhecimento, useBancoDeIdentidade, useCodexApi, type LugarDoPersonagem } from "../compendio/conhecimento";
import type { CharacterDraft } from "../rules/character-domain";
import { LOCAIS_DA_HISTORIA } from "./campos";

export type Historia = NonNullable<CharacterDraft["story"]>;
const PARES = [["originates", "naturalidade"], ["resident", "residencia"]] as const;
const EVENTO = "compendio5e:lugares";

/** A história com os vínculos atuais por cima: o nome do local vem do vínculo (ou fica o texto livre). */
export function historiaComLugares(historia: Historia, lugares: readonly LugarDoPersonagem[] | null): Historia {
  if (!lugares) return historia;
  const saida: Historia = { ...historia };
  for (const [kind, campo] of PARES) {
    const l = lugares.find(x => x.kind === kind), chave = LOCAIS_DA_HISTORIA[campo]!;
    if (l) { saida[chave] = l.locationId; saida[campo] = l.title ?? "Local não revelado"; }
  }
  return saida;
}

export function useLugaresDoPersonagem(characterId: string | undefined) {
  const api = useCodexApi(), { active } = useCampaigns(), ativo = useBancoDeIdentidade(), cid = active?.campaign.id;
  const [estado, setEstado] = useState<{ chave: string; lugares: LugarDoPersonagem[] }>(), [revisao, setRevisao] = useState(0);
  const chave = `${cid}:${characterId}`;
  useEffect(() => {
    let vivo = true;
    if (ativo && api?.lugares && cid && characterId) void api.lugares(cid, characterId).then(lugares => { if (vivo) setEstado({ chave, lugares }); }, () => {});
    const reler = () => setRevisao(r => r + 1);
    window.addEventListener(EVENTO, reler); const semFoco = aoVoltarParaAJanela(reler);
    return () => { vivo = false; window.removeEventListener(EVENTO, reler); semFoco(); };
  }, [api, ativo, cid, characterId, chave, revisao]);
  const lugares = ativo && estado?.chave === chave ? estado.lugares : null;
  /** Grava os vínculos escolhidos no formulário e devolve a história sem duplicar o nome do local. Sem a 0024, devolve como veio. */
  const gravar = useCallback(async (historia: Historia): Promise<Historia> => {
    if (!ativo || !api?.definirLugar || !cid || !characterId) return historia;
    const saida: Historia = { ...historia };
    for (const [kind, campo] of PARES) {
      const chaveLocal = LOCAIS_DA_HISTORIA[campo]!, novo = historia[chaveLocal] || null;
      if (novo !== (lugares?.find(x => x.kind === kind)?.locationId ?? null)) await api.definirLugar(cid, characterId, kind, novo);
      if (novo && saida[campo] === "Local não revelado") saida[campo] = "";
      delete saida[chaveLocal];
    }
    avisarConhecimento(); window.dispatchEvent(new Event(EVENTO));
    return saida;
  }, [ativo, api, cid, characterId, lugares]);
  return { lugares, gravar };
}
