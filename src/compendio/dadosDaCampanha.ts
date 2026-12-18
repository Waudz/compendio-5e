/** Leituras da 0027 compartilhadas pelas telas: objetos das Descobertas, imagens padrão da campanha e itens conhecidos.
 *  Tudo vem do servidor já filtrado para quem pergunta; sem a 0027 nada é consultado e a tela se comporta como antes. */
import { aoVoltarParaAJanela } from "../ui/aoVoltarParaAJanela";
import { useEffect, useState } from 'react';
import { useCampaigns } from '../CampaignsContext';
import { useModoJogador } from '../modoJogador';
import { useVersaoRegistros } from '../registrosStore';
import { jogadorPodeAdicionar } from '../catalogue/disponibilidade';
import { definirPadroesDaCampanha } from './imagensDescoberta';
import { srdItem } from '../catalogue/srd-2014-items';
import { EVENTO_CODEX, itemConhecido, useCodexApi, useConhecimento, type CodexApi, type Documento, type ObjetoDeDescoberta } from './conhecimento';

/** Consultas iguais feitas por várias telas ao mesmo tempo são uma só chamada. */
const emVoo = new WeakMap<CodexApi, Map<string, Promise<unknown>>>();
function unica<T>(api: CodexApi, chave: string, carregar: () => Promise<T>): Promise<T> {
  let mapa = emVoo.get(api);
  if (!mapa) { mapa = new Map(); emVoo.set(api, mapa); }
  const atual = mapa.get(chave) as Promise<T> | undefined;
  if (atual) return atual;
  const nova = carregar().finally(() => { mapa!.delete(chave); });
  mapa.set(chave, nova);
  return nova;
}

export function useBancoDeItens(): boolean { return !!useRespostaDoBancoDeItens(); }
/** Indefinido enquanto a consulta não respondeu. */
function useRespostaDoBancoDeItens(): boolean | undefined {
  const api = useCodexApi();
  const [estado, setEstado] = useState<{ api: unknown; ok: boolean }>();
  useEffect(() => {
    let vivo = true;
    if (api?.itens) void unica(api, 'itens', api.itens).then(ok => { if (vivo) setEstado({ api, ok }); }, () => { if (vivo) setEstado({ api, ok: false }); });
    return () => { vivo = false; };
  }, [api]);
  return !api?.itens ? false : estado?.api === api ? estado!.ok : undefined;
}

export function useItensAbertos(): boolean {
  const api = useCodexApi();
  const [estado, setEstado] = useState<{ api: unknown; ok: boolean }>();
  useEffect(() => {
    let vivo = true;
    if (api?.itensAbertos) void unica(api, 'itens-abertos', api.itensAbertos).then(ok => { if (vivo) setEstado({ api, ok }); }, () => {});
    return () => { vivo = false; };
  }, [api]);
  return estado?.api === api && !!estado?.ok;
}

/** Última resposta de cada consulta: ao abrir outra tela ela aparece na hora, sem passar pelo vazio. */
const ultimas = new WeakMap<CodexApi, Map<string, unknown>>();

/** Relê quando o conhecimento ou os registros mudam e quando a janela volta ao foco (outro aparelho pode ter alterado). */
function useDoBanco<T>(nome: string, carregar: ((cid: string) => Promise<T>) | undefined, vazio: T): { dados: T; pronto: boolean; /** Ainda não se sabe a resposta. */ aguardando: boolean; reler: () => void } {
  const api = useCodexApi(), { active } = useCampaigns(), registros = useVersaoRegistros(), resposta = useRespostaDoBancoDeItens(), ativo = !!resposta, previa = useModoJogador().ativa;
  const cid = active?.campaign.id, escopo = `${nome}:${cid}:${active?.role}:${previa}`;
  const [versao, setVersao] = useState(0), [estado, setEstado] = useState<{ escopo: string; dados: T | undefined }>();
  useEffect(() => {
    const f = () => setVersao(v => v + 1);
    window.addEventListener(EVENTO_CODEX, f); const semFoco = aoVoltarParaAJanela(f);
    return () => { window.removeEventListener(EVENTO_CODEX, f); semFoco(); };
  }, []);
  useEffect(() => {
    let vivo = true;
    if (ativo && api && cid && carregar) void unica(api, `${escopo}:${versao}:${registros}`, () => carregar(cid)).then(dados => {
      let mapa = ultimas.get(api); if (!mapa) ultimas.set(api, mapa = new Map());
      mapa.set(escopo, dados);
      if (vivo) setEstado({ escopo, dados });
    }, () => { if (vivo) setEstado(e => e?.escopo === escopo ? e : { escopo, dados: undefined }); });
    return () => { vivo = false; };
  }, [api, ativo, escopo, versao, registros]);
  const meu = ativo && estado?.escopo === escopo ? estado : undefined;
  const dados = meu?.dados ?? (ativo && api ? ultimas.get(api)?.get(escopo) as T | undefined : undefined);
  const aguardando = !!carregar && !!cid && dados === undefined && (resposta === undefined || (ativo && !meu));
  return { dados: dados ?? vazio, pronto: dados !== undefined, aguardando, reler: () => setVersao(v => v + 1) };
}

const SEM_OBJETOS: ObjetoDeDescoberta[] = [], SEM_IMAGENS: Record<string, string> = {}, SEM_ITENS: string[] = [];
export function useObjetos() { const api = useCodexApi(); return useDoBanco('objetos', api?.objetos, SEM_OBJETOS); }
export function useImagensPadrao() {
  const api = useCodexApi(), estado = useDoBanco('imagens', api?.imagensPadrao, SEM_IMAGENS);
  const { active } = useCampaigns(), previa = useModoJogador().ativa;
  const cid = active?.campaign.id, mestre = active?.role === 'mestre' && !previa, reler = estado.reler;
  // O aplicativo do mestre leva aos poucos as imagens antigas (texto no banco) para o Storage; uma vez por sessão e campanha.
  useEffect(() => {
    if (!mestre || !cid || !api?.moverImagensAntigas) return;
    let vivo = true;
    void api.moverImagensAntigas(cid).then(n => { if (vivo && n) reler(); }, () => {});
    return () => { vivo = false; };
  }, [mestre, cid, api]);   // eslint-disable-line react-hooks/exhaustive-deps
  definirPadroesDaCampanha(estado.dados);
  return estado;
}
export function useItensConhecidos() { const api = useCodexApi(); return useDoBanco('conhecidos', api?.itensConhecidos, SEM_ITENS); }

/** O catálogo oficial inteiro é consultável pelos jogadores (04/12/2026). `conhecido` segue servindo ao controle do mestre. */
export const ehMagico = (i: { raridade?: string }) => !!i.raridade && i.raridade !== 'mundano';
export function useVisibilidadeDeItens() {
  const { active } = useCampaigns(), previa = useModoJogador().ativa, banco = useBancoDeItens(), conhecidos = useItensConhecidos(), { items } = useConhecimento();
  const mestre = active?.role === 'mestre' && !previa;
  const lista = new Set(conhecidos.dados);
  const conhecido = (id: string) => { const d = srdItem(id); return (!!d && !ehMagico(d)) || lista.has(id) || itemConhecido(items, id); };
  return {
    banco, mestre, conhecido, reler: conhecidos.reler,
    /** O que o jogador pode consultar: todo o catálogo oficial; criações da campanha, quando conhecidas. */
    podeVer: (id: string) => mestre || jogadorPodeAdicionar(id) || (banco && lista.has(id)) || itemConhecido(items, id),
  };
}

const APARENCIAS: [RegExp, string][] = [
  [/^anel/i, 'Anel desconhecido'], [/espada|lâmina|cimitarra|rapieira/i, 'Espada desconhecida'], [/amuleto|colar|medalh|periapto|talism/i, 'Amuleto desconhecido'],
  [/po[cç][aã]o|elixir|filtro/i, 'Frasco desconhecido'], [/pergaminho/i, 'Pergaminho desconhecido'], [/varinha/i, 'Varinha desconhecida'], [/cajado|bast[aã]o/i, 'Cajado desconhecido'],
  [/manto|capa/i, 'Manto desconhecido'], [/botas|sapat/i, 'Botas desconhecidas'], [/luvas|manoplas/i, 'Luvas desconhecidas'], [/armadura|cota/i, 'Armadura desconhecida'],
  [/escudo/i, 'Escudo desconhecido'], [/arco|besta/i, 'Arco desconhecido'], [/machado/i, 'Machado desconhecido'], [/adaga|faca|punhal/i, 'Adaga desconhecida'],
  [/martelo|maça/i, 'Martelo desconhecido'], [/elmo|chap[eé]u|tiara|diadema/i, 'Adorno de cabeça desconhecido'], [/cintur[aã]o|cinto/i, 'Cinto desconhecido'],
];
/** Nome aparente sugerido a partir do tipo de objeto; o mestre pode trocar antes ou depois. */
export const nomeAparentePadrao = (nome: string) => APARENCIAS.find(([r]) => r.test(nome))?.[1] ?? 'Item desconhecido';
const SEM_DOCUMENTOS: Documento[] | null = null;
/** Documentos que quem olha pode ler (0029). `null`: indisponível ou ainda carregando. */
export function useDocumentos() { const api = useCodexApi(); return useDoBanco<Documento[] | null>('documentos', api?.documentos, SEM_DOCUMENTOS); }
