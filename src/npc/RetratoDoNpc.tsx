/** Liga a ficha de um NPC à imagem do registro dele (só o mestre, com armazenamento) e copia uma vez os retratos antigos da ficha. */
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useCampaigns } from '../CampaignsContext';
import { avisarConhecimento, EVENTO_CODEX, useCodexApi, useConhecimento } from '../compendio/conhecimento';
import { type Enquadramento } from '../imagem/enquadramento';
import { useCapa, useFichas } from '../RegistrosContext';
import { BotaoDeVisibilidade } from '../compendio/BotaoDeVisibilidade';
import { SeloDoRetrato } from '../compendio/SeloDoRetrato';
import { MarcasDoNpcContext } from '../ficha/acoesDoRegistro';
import { adotarRetratoDaFicha, salvarRetratoNoRegistro, useImagensDeNpcs } from './retrato';

export type RetratoDoRegistro = {
  /** Imagem do registro com o enquadramento; null enquanto ele não tem imagem própria. */
  imagem: string | null;
  enviar: (arquivo: File, framing: Enquadramento) => Promise<void>;
  enquadrar: (framing: Enquadramento) => Promise<void>;
  remover: () => Promise<void>;
};
const Contexto = createContext<RetratoDoRegistro | null>(null);
export const useRetratoDoRegistro = () => useContext(Contexto);

export function RetratoDoNpc({ id, children }: { id: string; children: ReactNode }) {
  const api = useCodexApi(), capa = useCapa(), { active } = useCampaigns(), { items } = useConhecimento();
  const entry = active?.role === 'mestre' ? items.find(e => e.id === id && e.category === 'npc') : undefined;
  const imagem = useImagensDeNpcs(api, entry ? [entry] : []).get(id) ?? null;
  const gravar = async (dados: Parameters<typeof salvarRetratoNoRegistro>[3]) => { await salvarRetratoNoRegistro(api!, active!.campaign.id, id, dados); avisarConhecimento(); };
  const valor = api && capa && entry ? { imagem, enviar: (arquivo: File, framing: Enquadramento) => gravar({ arquivo, framing }), enquadrar: (framing: Enquadramento) => gravar({ framing }), remover: () => gravar({ remover: true }) } : null;
  const marcas = entry ? { olho: <BotaoDeVisibilidade entry={entry}/>, marcaDoRetrato: <SeloDoRetrato entry={entry}/> } : null;
  return <MarcasDoNpcContext.Provider value={marcas}><Contexto.Provider value={valor}>{children}</Contexto.Provider></MarcasDoNpcContext.Provider>;
}

export function AdotarRetratosDosNpcs() {
  const api = useCodexApi(), fichas = useFichas(), capa = useCapa(), { active } = useCampaigns();
  const campanha = active?.role === 'mestre' ? active.campaign.id : null;
  const tentados = useRef(new Set<string>()), ocupado = useRef(false), [sinal, setSinal] = useState(0);
  useEffect(() => { const f = () => setSinal(v => v + 1); window.addEventListener(EVENTO_CODEX, f); return () => window.removeEventListener(EVENTO_CODEX, f); }, []);
  useEffect(() => {
    if (!campanha || !api || !fichas || !capa || ocupado.current) return;
    ocupado.current = true;
    void (async () => {
      let copiou = false;
      for (const e of await api.list(campanha)) {
        if (e.category !== 'npc' || !e.characterSheet || e.imagePath || tentados.current.has(e.id)) continue;
        tentados.current.add(e.id);
        // sem acesso ao arquivo (ex.: endereço externo que não permite cópia): a ficha continua mostrando o dela
        try { copiou = await adotarRetratoDaFicha(api, fichas, capa, campanha, e) || copiou; } catch (erro) { console.warn('Retrato de NPC não copiado para o registro.', erro); }
      }
      if (copiou) avisarConhecimento();
    })().catch(() => {}).finally(() => { ocupado.current = false; });
  }, [campanha, !!api, !!fichas, !!capa, sinal]);
  return null;
}

/** Retratos para listas que identificam por id (Iniciativa): a imagem do registro vale sobre a antiga da ficha. */
export function useComRetratosDosNpcs(base: ReadonlyMap<string, string>) {
  const api = useCodexApi(), { items } = useConhecimento();
  const npcs = useImagensDeNpcs(api, items);
  return npcs.size ? new Map([...base, ...npcs]) : base;
}
