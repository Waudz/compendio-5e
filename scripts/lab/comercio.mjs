// Laboratório local: aventureiros com moedas para testar o comércio (compra coletiva, troco, pagadores).
// Idempotente: reaproveita os personagens pelo nome e redefine as moedas a cada execução. Só 127.0.0.1.
// Uso: node scripts/lab/comercio.mjs   (depois de preparar.mjs)
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {localOrigin} from '../alpha/local-only.mjs';

const status = JSON.parse(await readFile('/tmp/compendio-lab/status.json', 'utf8'));
const contas = JSON.parse(await readFile('/tmp/compendio-lab/contas.json', 'utf8'));
const origin = localOrigin(status.API_URL);
async function api(path, {token, method = 'GET', body, admin = false} = {}) {
  const key = admin ? status.SERVICE_ROLE_KEY : status.ANON_KEY;
  const r = await fetch(origin + path, {method, headers: {apikey: key, Authorization: `Bearer ${token || key}`,
    'Content-Type': 'application/json', Prefer: 'return=representation'}, body: body === undefined ? undefined : JSON.stringify(body)});
  const text = await r.text();
  if (!r.ok) throw new Error(`${method} ${path.split('?')[0]}: ${r.status} ${text.slice(0, 300)}`);
  try { return JSON.parse(text); } catch { return text; }
}
const entrar = async c => (await api('/auth/v1/token?grant_type=password', {method: 'POST', body: {email: c.email, password: c.senha}})).access_token;
const jogador = await entrar(contas.jogador);
const cid = contas.campanha;
// Moedas variadas de propósito: só PO (troco), só PC, mistas e sem moedas.
const herois = [
  {nome: 'Aldric', currency: {gp: 50}},
  {nome: 'Brina', currency: {gp: 3, sp: 12, cp: 30}},
  {nome: 'Corvo', currency: {pp: 2}},
  {nome: 'Dália', currency: {cp: 15}},
];
const existentes = await api(`/rest/v1/character_sheets?campaign_id=eq.${cid}&select=character_id,draft->>name`, {admin: true});
for (const h of herois) {
  let id = existentes.find(e => e.name === h.nome)?.character_id;
  if (!id) [{character_id: id}] = await api('/rest/v1/rpc/create_guided_character', {token: jogador, method: 'POST',
    body: {p_campaign_id: cid, p_title: h.nome, p_meta: {}, p_publish: true, p_draft: {name: h.nome, level: 3, inventory: []}}});
  // moedas da campanha são do mestre: grava direto no Postgres do laboratório (o REST recusa até o service_role)
  execFileSync('docker', ['exec', '-i', 'supabase_db_compendio-alpha-isolated', 'psql', '-U', 'postgres', '-q', '-v', 'ON_ERROR_STOP=1',
    '-c', `update public.character_sheets set draft=jsonb_set(draft,'{currency}','${JSON.stringify(h.currency)}'::jsonb) where character_id='${id}'`]);
  console.log(`${h.nome}: ${id} ${JSON.stringify(h.currency)}`);
}
