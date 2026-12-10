/* Service worker do Compêndio 5e. Cuida só do que é seguro: o aplicativo (mesma origem) e uma página de aviso sem conexão.
   Nada do Supabase passa por aqui (outras origens nunca são interceptadas) e nenhum dado de campanha é guardado em cache.
   A constante abaixo é trocada a cada build; a versão nova só assume depois do aviso discreto "Atualizar". */
const VERSAO = "__VERSAO__";
const CACHE = "compendio-" + VERSAO;
const RAIZ = self.registration.scope;
const SEM_CONEXAO = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sem conexão</title>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#141D27;color:#E6EDF5;font:16px system-ui,sans-serif;text-align:center;padding:24px">
<div><h1 style="font-size:20px">Sem conexão</h1><p>O Compêndio precisa de internet para abrir a campanha. Confira a rede e tente de novo.</p>
<button onclick="location.reload()" style="padding:10px 16px;border-radius:8px;border:0;background:#3B82F6;color:#fff;font:inherit">Tentar de novo</button></div></body></html>`;

self.addEventListener("install", evento => {
  // guarda a página inicial para abrir o aplicativo quando a rede falhar; não ativa sozinho (espera a confirmação)
  evento.waitUntil(caches.open(CACHE).then(c => c.add(new Request(RAIZ, { cache: "reload" }))).catch(() => {}));
});
self.addEventListener("activate", evento => {
  evento.waitUntil(caches.keys().then(chaves => Promise.all(chaves.filter(k => k.startsWith("compendio-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("message", evento => { if (evento.data === "ATUALIZAR") self.skipWaiting(); });

self.addEventListener("fetch", evento => {
  const pedido = evento.request, url = new URL(pedido.url);
  if (pedido.method !== "GET" || url.origin !== self.location.origin || !url.href.startsWith(RAIZ)) return;
  if (pedido.mode === "navigate") {
    // sempre a versão mais nova quando há rede; a guardada só serve de reserva
    // `no-cache`: confere com o servidor; sem isso o cache HTTP (10 min) devolve a página antiga logo depois de publicar
    evento.respondWith(fetch(pedido.url, { cache: "no-cache", credentials: "same-origin" }).then(r => { if (r.ok) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(RAIZ, copia)); } return r; })
      .catch(() => caches.match(RAIZ).then(r => r ?? new Response(SEM_CONEXAO, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }))));
    return;
  }
  if (url.pathname.includes("/assets/")) {
    // arquivos com hash no nome nunca mudam: cache primeiro
    evento.respondWith(caches.match(pedido).then(guardado => guardado ?? fetch(pedido).then(r => { if (r.ok) { const copia = r.clone(); /* antes de a resposta ser lida pela página */ evento.waitUntil(caches.open(CACHE).then(c => c.put(pedido, copia))); } return r; })));
  }
});
