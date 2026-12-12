// Leituras iguais compartilhadas. Muitas telas e ganchos pedem a MESMA coisa ao servidor (cada um com seu intervalo, foco e aviso em
// tempo real). Aqui, pedidos iguais em andamento ou recém-respondidos viram um só. Qualquer gravação ou aviso de mudança esvazia o
// que estava guardado. Login e renovação de sessão não passam por aqui.
type Entrada = { em: number; resposta: Promise<Response>; pronta: boolean; fixa: boolean };
const guardadas = new Map<string, Entrada>();
const VALIDADE = 4_000, VALIDADE_DE_CAPACIDADE = 300_000, ESPERA_MAXIMA = 15_000;
const LEITURAS = /\/rest\/v1\/rpc\/codex_(list|definitions_for|notification_feed|links_for|holders?|documents|item_images|known_items|npc_groups_list|pins_list|comercio_listar|comercio_inventarios|gallery_list|discovery_images|character_places|diary_links_for|objects_for|capabilities|\w+_capability)(\?|$)/;

/** Esvazia as leituras guardadas (as respostas de capacidade do banco continuam valendo). */
export function limparLeituras() {
  for (const [chave, e] of guardadas) if (!e.fixa) guardadas.delete(chave);
}
if (typeof window !== "undefined") window.addEventListener("compendio:conhecimento", limparLeituras);

export function compartilharLeituras(buscar: typeof fetch, agora: () => number = Date.now): typeof fetch {
  return (entrada, init) => {
    const url = typeof entrada === "string" ? entrada : entrada instanceof URL ? entrada.href : entrada.url;
    const metodo = (init?.method ?? "GET").toUpperCase();
    if (!url.includes("/rest/v1/")) return buscar(entrada, init);
    const leitura = metodo === "GET" || metodo === "HEAD" || (metodo === "POST" && LEITURAS.test(url));
    if (!leitura) {   // gravação: o que foi lido antes (ou durante) não vale mais
      limparLeituras();
      return buscar(entrada, init).finally(limparLeituras);
    }
    if (init?.signal) return buscar(entrada, init);
    const cabecalhos = new Headers(init?.headers);
    const chave = [metodo, url, typeof init?.body === "string" ? init.body : "", cabecalhos.get("authorization"), cabecalhos.get("accept"), cabecalhos.get("range"), cabecalhos.get("prefer")].join(" ");
    const atual = guardadas.get(chave);
    if (atual && agora() - atual.em < (!atual.pronta ? ESPERA_MAXIMA : atual.fixa ? VALIDADE_DE_CAPACIDADE : VALIDADE)) return atual.resposta.then(r => r.clone());
    const nova: Entrada = { em: agora(), resposta: buscar(entrada, init), pronta: false, fixa: /_capability|codex_capabilities/.test(url) };
    guardadas.set(chave, nova);
    const esquecer = () => { if (guardadas.get(chave) === nova) guardadas.delete(chave); };
    nova.resposta.then(r => { if (r.ok) { nova.pronta = true; nova.em = agora(); } else esquecer(); }, esquecer);
    return nova.resposta.then(r => r.clone());
  };
}
