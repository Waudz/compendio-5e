// Função Edge "assistente": conector MCP (HTTP) que deixa o Claude preparar a campanha.
// A credencial é a CHAVE DO ASSISTENTE que o mestre gera no app (Gerenciar → Assistente), enviada como
// `Authorization: Bearer cmp_…` ou, para conectores que só aceitam um endereço, `?chave=cmp_…`.
// A função não usa a service_role: chama `assistant_call` com a chave pública, e o banco decide tudo.
// Publicar SEM verificação de JWT do Supabase (a chave do assistente não é um JWT):
//   supabase functions deploy assistente --no-verify-jwt
// O núcleo vem de src/assistente/nucleo.ts, empacotado por scripts/assistente/empacotar.mjs.
// @ts-nocheck — arquivo de Deno, fora do tsconfig do app.
import { atenderHttp, chamarPorRest } from './nucleo.gen.js';

const URL_PROJETO = Deno.env.get('SUPABASE_URL')!;
const CHAVE_PUBLICA = Deno.env.get('SUPABASE_ANON_KEY')!;
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type, mcp-protocol-version, mcp-session-id', 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS' };
const json = (corpo: unknown, status = 200) => new Response(corpo === undefined ? null : JSON.stringify(corpo), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  // transporte HTTP do MCP sem fluxo do servidor: GET não abre SSE
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: { ...cors, Allow: 'POST, OPTIONS' } });
  const cabecalho = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  const chave = cabecalho.startsWith('cmp_') ? cabecalho : new URL(req.url).searchParams.get('chave') ?? '';
  if (!/^cmp_[0-9a-f]{64}$/.test(chave)) return json({ jsonrpc: '2.0', id: null, error: { code: -32001, message: 'Falta a chave do assistente (gere no app: Gerenciar campanha → Assistente).' } }, 401);
  let corpo: unknown;
  try { corpo = await req.json(); } catch { return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON inválido' } }, 400); }
  const r = await atenderHttp(chamarPorRest(URL_PROJETO, CHAVE_PUBLICA, chave), corpo);
  return json(r.corpo, r.status);
});
