// Cópia de RECUPERAÇÃO local: quando um salvamento no servidor falha (rede, conflito, migração pendente), as alterações não enviadas ficam
// guardadas neste navegador para não se perderem se a aba for fechada ou a página recarregada. Apagada quando o salvamento dá certo, no
// descarte explícito e no logout (a chave contém `:<usuário>:`). Higiene contra perda de dados, NÃO persistência nem segurança.
import { lerPersonagemGuiado, SCHEMA_PERSONAGEM_GUIADO } from "./armazenamento";
import type { EstadoPersonagem } from "./repositorio";

export type Recuperacao = { estado: EstadoPersonagem; baseRevisao: number | null; motivo: string; em: string };
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const seguro = (): Store | null => { try { return localStorage; } catch { return null; } };
const ID = /^[\w-]{1,64}$/;
const chave = (user: string, campaign: string, id: string) => {
  if (![user, campaign, id].every(x => ID.test(x))) throw new Error("Identificador inválido para a recuperação.");
  return `compendio5e:experimental:criador-recuperacao:v1:${user}:${campaign}:${id}`;
};

export function gravarRecuperacao(user: string, campaign: string, id: string, r: Recuperacao, store: Store | null = seguro()): boolean {
  try { if (!store) return false; store.setItem(chave(user, campaign, id), JSON.stringify({ ...r, personagem: { schemaVersion: SCHEMA_PERSONAGEM_GUIADO, draft: r.estado.draft, identity: r.estado.identity, savedAt: r.em } })); return true; }
  catch { return false; }   // sem armazenamento: o aviso na tela continua dizendo que as alterações não foram salvas
}
export function lerRecuperacao(user: string, campaign: string, id: string, store: Store | null = seguro()): Recuperacao | null {
  try {
    const raw = store?.getItem(chave(user, campaign, id)); if (!raw) return null;
    const w = JSON.parse(raw) as { baseRevisao?: unknown; motivo?: unknown; em?: unknown; personagem?: unknown };
    const p = lerPersonagemGuiado(JSON.stringify(w.personagem));
    return { estado: { draft: p.draft, identity: p.identity }, baseRevisao: Number.isInteger(w.baseRevisao) ? (w.baseRevisao as number) : null, motivo: typeof w.motivo === "string" ? w.motivo : "", em: typeof w.em === "string" ? w.em : p.savedAt };
  } catch { return null; }   // cópia ilegível não é restaurada (nem derruba a tela)
}
/** Aba do rascunho de personagem novo ainda não salvo (o mais recente), para "Novo personagem" continuar de onde parou. */
export function rascunhoNovoPendente(user: string, campaign: string, store: Storage | null = seguro() as Storage | null): string | null {
  try {
    const prefixo = chave(user, campaign, "x").slice(0, -1) + "novo-";
    let melhor: { tab: string; em: string } | null = null;
    for (let i = 0; store && i < store.length; i++) {
      const k = store.key(i);
      if (!k?.startsWith(prefixo) || k.includes(":novo-npc-")) continue;
      const tab = k.slice(prefixo.length - 5), r = lerRecuperacao(user, campaign, tab, store);
      if (r && (!melhor || r.em > melhor.em)) melhor = { tab, em: r.em };
    }
    return melhor?.tab ?? null;
  } catch { return null; }
}
export function limparRecuperacao(user: string, campaign: string, id: string, store: Store | null = seguro()) { try { store?.removeItem(chave(user, campaign, id)); } catch { /* ignora */ } }

/** Aba de personagem NOVO (`criador:novo-<uuid>`): depois do primeiro salvamento o id passa a ser o do servidor. Guardamos o vínculo para a aba
 * reabrir o mesmo personagem depois de recarregar (em vez de parecer inexistente ou criar um duplicado). Apagado no logout (contém `:<usuário>:`). */
const chaveMapa = (user: string, campaign: string, tab: string) => {
  if (![user, campaign, tab].every(x => ID.test(x))) throw new Error("Identificador inválido.");
  return `compendio5e:experimental:criador-aba:v1:${user}:${campaign}:${tab}`;
};
export const ehPersonagemNovo = (tab: string) => tab.startsWith("novo-");
export function gravarMapaAba(user: string, campaign: string, tab: string, idServidor: string, store: Store | null = seguro()) { try { store?.setItem(chaveMapa(user, campaign, tab), idServidor); } catch { /* sem armazenamento */ } }
export function lerMapaAba(user: string, campaign: string, tab: string, store: Store | null = seguro()): string | null {
  try { const v = store?.getItem(chaveMapa(user, campaign, tab)); return v && ID.test(v) ? v : null; } catch { return null; }
}

/** Etapa em que a criação parou, por ficha já salva: existe só enquanto a criação não terminou. */
const chaveEtapa = (user: string, campaign: string, id: string) => `compendio5e:experimental:criador-etapa:v1:${user}:${campaign}:${id}`;
export function gravarEtapa(user: string, campaign: string, id: string, etapa: string, store: Store | null = seguro()) { try { store?.setItem(chaveEtapa(user, campaign, id), etapa); } catch { /* sem armazenamento */ } }
export function lerEtapa(user: string, campaign: string, id: string, store: Store | null = seguro()): string | null { try { return store?.getItem(chaveEtapa(user, campaign, id)) ?? null; } catch { return null; } }
export function limparEtapa(user: string, campaign: string, id: string, store: Store | null = seguro()) { try { store?.removeItem(chaveEtapa(user, campaign, id)); } catch { /* ignora */ } }

/** Criações que ainda só existem neste navegador (sem nome ou sem conexão quando foram interrompidas), da mais recente à mais antiga. */
export function rascunhosPendentes(user: string, campaign: string, store: Storage | null = seguro() as Storage | null): { tab: string; nome: string; nivel: number; em: string }[] {
  try {
    const prefixo = chave(user, campaign, "x").slice(0, -1), achados: { tab: string; nome: string; nivel: number; em: string }[] = [];
    for (let i = 0; store && i < store.length; i++) {
      const k = store.key(i);
      if (!k?.startsWith(prefixo + "novo-") || k.startsWith(prefixo + "novo-npc-")) continue;
      const tab = k.slice(prefixo.length), r = lerRecuperacao(user, campaign, tab, store);
      if (r && !lerMapaAba(user, campaign, tab, store)) achados.push({ tab, nome: r.estado.draft.name.trim() || "Sem nome", nivel: r.estado.draft.level, em: r.em });
    }
    return achados.sort((a, b) => b.em.localeCompare(a.em));
  } catch { return []; }
}
