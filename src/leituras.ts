// Leituras do servidor com memória. Muitas telas e ganchos pedem a MESMA coisa (cada um com seu intervalo, foco e aviso em tempo
// real) e algumas respostas são grandes (imagens em base64 dentro do JSON). Cada tipo de leitura tem sua validade; gravações e avisos
// de mudança esvaziam só o que podem ter alterado. Imagens e arquivos ficam também guardados no aparelho. Login não passa por aqui.
type Tipo = "normal" | "pesada" | "capacidade" | "imagem" | "assinatura" | "arquivo";
type Entrada = { em: number; resposta: Promise<Response>; pronta: boolean; tipo: Tipo };
const guardadas = new Map<string, Entrada>();
export const VALIDADES: Record<Tipo, number> = { normal: 10_000, pesada: 60_000, capacidade: 300_000, imagem: 1_800_000, assinatura: 3_000_000, arquivo: 86_400_000 };
const ESPERA_MAXIMA = 15_000, NO_APARELHO = "compendio-leituras-v1";

const RPC = /\/rest\/v1\/rpc\/(\w+)/;
const IMAGENS = /^codex_(discovery_images|item_images|gallery_list)$/;
const PESADAS = /^codex_(list|definitions_for|notification_feed|pins_list|npc_groups_list|comercio_listar)$/;
const COMUNS = /^(codex_(list_stamp|links_for|holders?|documents|known_items|comercio_inventarios|character_places|diary_links_for|objects_for|preview)|character_states|character_offers)$/;
const GRAVA_IMAGEM = /^codex_(discovery_image_set|gallery_(add|rename|default|remove)|item_gallery_(add|default))$/;
// ações de jogo frequentes (vida, consumíveis): não mudam as listas grandes da campanha
const SO_FICHA = /^(alterar_vitais|publicar_pv_maximo|usar_consumivel|usar_consumivel_em|curar_com_maos)$/;
const MOVIMENTACAO_COMERCIAL = /^codex_(trade(?:_batch)?|comercio_vender|service_charge|entrega_comercial_lote)$/;
const LEITURAS_COMERCIAIS = /\/rest\/v1\/(?:codex_storages\b|character_sheets\b|npc_inventories\b|rpc\/(?:codex_(?:list|notification_feed|comercio_inventarios|holders?|known_items|objects_for)\b))/;
const TABELAS_DE_JOGO = /\/rest\/v1\/(character_sheets|campaign_combats|campaign_encounters|character_life)\b/;

const esquecer = (tipos: readonly Tipo[]) => { for (const [chave, e] of guardadas) if (tipos.includes(e.tipo)) guardadas.delete(chave); };
/** Esvazia as leituras comuns e pesadas (imagens, arquivos e capacidades continuam valendo). */
export function limparLeituras() { esquecer(["normal", "pesada"]); }
/** Só o que muda no jogo (fichas, combate, encontros): o aviso de uma ficha alterada não baixa o Compêndio inteiro de novo. */
export function limparLeiturasDoJogo() { esquecer(["normal"]); }
/** As imagens da campanha mudaram (aqui ou em outro aparelho). */
export function limparImagens() {
  esquecer(["imagem"]);
  if (typeof caches !== "undefined") void caches.open(NO_APARELHO).then(async c => { for (const r of await c.keys()) if (r.url.includes("/imagem/")) await c.delete(r); }).catch(() => {});
}
/** Ao sair da conta: nada do que foi lido fica no aparelho. */
export function esquecerTudo() {
  guardadas.clear();
  if (typeof caches !== "undefined") void caches.delete(NO_APARELHO).catch(() => {});
}
if (typeof window !== "undefined") window.addEventListener("compendio:conhecimento", limparLeituras);

/** Quem está lendo: o mesmo usuário continua o mesmo quando o token é renovado. */
function dono(autorizacao: string | null): string {
  try { return (JSON.parse(atob((autorizacao ?? "").split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))) as { sub?: string }).sub ?? autorizacao ?? ""; }
  catch { return autorizacao ?? ""; }
}
function resumo(texto: string): string {
  let a = 0x811c9dc5, b = 0x01000193;
  for (let i = 0; i < texto.length; i++) { const c = texto.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 2246822519); }
  return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}${texto.length}`;
}

/** Um limite por requisição compartilhada, inclusive quando o transporte não responde ao aborto. */
async function buscarComPrazo(buscar: typeof fetch, entrada: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const controle = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      new Promise<never>((_, rejeitar) => {
        timer = setTimeout(() => {
          rejeitar(new DOMException("Tempo limite excedido ao carregar dados.", "TimeoutError"));
          controle.abort();
        }, ESPERA_MAXIMA);
      }),
      buscar(entrada, { ...init, signal: controle.signal }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/** Imagens e arquivos sobrevivem a recarregar o aplicativo (Cache Storage); sem ele, vale só a memória. */
async function doAparelho(tipo: Tipo, chave: string, agora: number, buscar: () => Promise<Response>): Promise<Response> {
  if ((tipo !== "imagem" && tipo !== "arquivo") || typeof caches === "undefined") return buscar();
  const endereco = `https://leituras.local/${tipo}/${resumo(chave)}`;
  let cofre: Cache | undefined;
  try {
    cofre = await caches.open(NO_APARELHO);
    const salva = await cofre.match(endereco);
    if (salva && agora - Number(salva.headers.get("x-lida-em")) < VALIDADES[tipo]) return salva;
  } catch { cofre = undefined; }
  const nova = await buscar();
  if (nova.ok && cofre) {
    const copia = nova.clone(), cabecalhos = new Headers(copia.headers); cabecalhos.set("x-lida-em", String(agora));
    void copia.blob().then(corpo => cofre!.put(endereco, new Response(corpo, { status: copia.status, headers: cabecalhos }))).catch(() => {});
  }
  return nova;
}

export function compartilharLeituras(buscar: typeof fetch, agora: () => number = Date.now): typeof fetch {
  return (entrada, init) => {
    const url = typeof entrada === "string" ? entrada : entrada instanceof URL ? entrada.href : entrada.url;
    const metodo = (init?.method ?? "GET").toUpperCase(), ler = metodo === "GET" || metodo === "HEAD";
    let tipo: Tipo | null = null;
    if (url.includes("/auth/v1/logout")) esquecerTudo();
    if (url.includes("/storage/v1/object/")) {
      if (url.includes("/object/sign/") && metodo === "POST") tipo = "assinatura";
      else if (ler && !url.includes("/object/sign/")) tipo = "arquivo";
    } else if (url.includes("/rest/v1/")) {
      const rpc = RPC.exec(url)?.[1];
      if (rpc) tipo = IMAGENS.test(rpc) ? "imagem" : PESADAS.test(rpc) ? "pesada" : /_capability$|^codex_capabilities$/.test(rpc) ? "capacidade" : COMUNS.test(rpc) ? "normal" : null;
      else if (ler) tipo = url.includes("/rest/v1/codex_storages") ? "pesada" : "normal";
      if (!tipo) {   // gravação: o que foi lido antes (ou durante) e pode ter mudado não vale mais
        const limpar = () => {
          if (rpc && GRAVA_IMAGEM.test(rpc)) limparImagens();
          if (rpc && MOVIMENTACAO_COMERCIAL.test(rpc)) {
            for (const chave of guardadas.keys()) if (LEITURAS_COMERCIAIS.test(chave.split(" ")[1])) guardadas.delete(chave);
          } else if ((rpc && SO_FICHA.test(rpc)) || TABELAS_DE_JOGO.test(url)) limparLeiturasDoJogo(); else limparLeituras();
        };
        limpar();
        return buscar(entrada, init).finally(limpar);
      }
    }
    if (!tipo || init?.signal) return buscar(entrada, init);
    const cabecalhos = new Headers(init?.headers);
    const chave = [metodo, url, typeof init?.body === "string" ? init.body : "", dono(cabecalhos.get("authorization")), cabecalhos.get("accept"), cabecalhos.get("range"), cabecalhos.get("prefer")].join(" ");
    const atual = guardadas.get(chave);
    if (atual && agora() - atual.em < (atual.pronta ? VALIDADES[atual.tipo] : ESPERA_MAXIMA)) return atual.resposta.then(r => r.clone());
    const nova: Entrada = { em: agora(), resposta: doAparelho(tipo, chave, agora(), () => buscarComPrazo(buscar, entrada, init)), pronta: false, tipo };
    guardadas.set(chave, nova);
    const largar = () => { if (guardadas.get(chave) === nova) guardadas.delete(chave); };
    nova.resposta.then(r => { if (r.ok) { nova.pronta = true; nova.em = agora(); } else largar(); }, largar);
    return nova.resposta.then(r => r.clone());
  };
}
