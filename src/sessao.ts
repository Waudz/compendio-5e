// Persistência da sessão do Supabase: o que a biblioteca guarda no aparelho e como falhas passageiras são tratadas.
// Nada aqui cria autenticação própria nem lê o conteúdo dos tokens.
type Guarda = Pick<Storage, "length" | "key" | "getItem">;
const CHAVE_DA_SESSAO = /^sb-[\w-]+-auth-token$/;

/** Há uma sessão salva neste aparelho (mesmo que o acesso tenha vencido e ainda não tenha dado para renovar). */
export function sessaoGuardada(store: Guarda | null = typeof localStorage === "undefined" ? null : localStorage): boolean {
  try {
    for (let i = 0; store && i < store.length; i++) {
      const k = store.key(i);
      if (k && CHAVE_DA_SESSAO.test(k) && /"refresh_token"\s*:\s*"[^"]/.test(store.getItem(k) ?? "")) return true;
    }
  } catch { /* sem armazenamento */ }
  return false;
}

/** A biblioteca só preserva a sessão em falhas que reconhece como de rede (502–504). Excesso de pedidos (429) e erro interno do servidor
 * na RENOVAÇÃO também são passageiros: sem isto, apagariam a sessão. Recusa de verdade (400/401/403) continua passando como veio. */
export const fetchDeSessao = (base: typeof fetch = (...a) => fetch(...a)): typeof fetch => async (entrada, init) => {
  const resposta = await base(entrada, init);
  const url = typeof entrada === "string" ? entrada : entrada instanceof URL ? entrada.href : entrada.url;
  return url.includes("grant_type=refresh_token") && (resposta.status === 429 || resposta.status >= 500)
    ? new Response(null, { status: 503, statusText: "Indisponível no momento" })
    : resposta;
};
