// Laboratório local: cria contas sintéticas (mestre e jogador), uma campanha de teste
// e o convite aceito, só no Supabase descartável de 127.0.0.1. Nunca toca produção.
// Uso: node scripts/lab/preparar.mjs  → grava /tmp/compendio-lab/contas.json (fora do repositório)
import {readFile, writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {localOrigin} from '../alpha/local-only.mjs';

const status = JSON.parse(await readFile('/tmp/compendio-lab/status.json', 'utf8'));
const origin = localOrigin(status.API_URL);
const senha = randomUUID() + '!aA7';

async function api(path, {token, method = 'GET', body, admin = false} = {}) {
  const key = admin ? status.SERVICE_ROLE_KEY : status.ANON_KEY;
  const r = await fetch(origin + path, {method, headers: {apikey: key, Authorization: `Bearer ${token || key}`,
    'Content-Type': 'application/json', Prefer: 'return=representation'}, body: body === undefined ? undefined : JSON.stringify(body)});
  const text = await r.text();
  if (!r.ok) throw new Error(`${method} ${path.split('?')[0]}: ${r.status} ${text.slice(0, 300)}`);
  try { return JSON.parse(text); } catch { return text; }
}
const rpc = (nome, token, body) => api('/rest/v1/rpc/' + nome, {token, method: 'POST', body});

async function conta(rotulo, nome) {
  const email = `${rotulo}@lab.example.test`;
  const existentes = await api('/auth/v1/admin/users?per_page=200', {admin: true});
  const antigo = existentes.users?.find(u => u.email === email);
  if (antigo) await api('/auth/v1/admin/users/' + antigo.id, {admin: true, method: 'PUT', body: {password: senha}});
  else await api('/auth/v1/admin/users', {admin: true, method: 'POST', body: {email, password: senha, email_confirm: true}});
  const s = await api('/auth/v1/token?grant_type=password', {method: 'POST', body: {email, password: senha}});
  await api(`/rest/v1/profiles?id=eq.${s.user.id}`, {token: s.access_token, method: 'PATCH', body: {display_name: nome}});
  return {email, senha, id: s.user.id, token: s.access_token};
}

const mestre = await conta('mestre', 'Mestre do Laboratório');
const jogador = await conta('jogador', 'Jogador do Laboratório');
const minhas = await api('/rest/v1/campaigns?select=id,name', {token: mestre.token});
let campanha = minhas.find(c => c.name === 'Campanha de Laboratório')?.id;
if (!campanha) {
  campanha = await rpc('create_campaign', mestre.token, {p_name: 'Campanha de Laboratório'});
  const codigo = await rpc('create_invite', mestre.token, {p_campaign_id: campanha});
  await rpc('join_campaign', jogador.token, {p_code: codigo});
}
const saida = {url: origin, anonKey: status.ANON_KEY, campanha,
  mestre: {email: mestre.email, senha, id: mestre.id}, jogador: {email: jogador.email, senha, id: jogador.id}};
await writeFile('/tmp/compendio-lab/contas.json', JSON.stringify(saida, null, 2), {mode: 0o600});
console.log(`Contas prontas: ${mestre.email} e ${jogador.email}; campanha ${campanha}.`);
console.log('Para abrir o app neste banco: VITE_SUPABASE_URL=%s VITE_SUPABASE_ANON_KEY=<anon local> npm run dev', origin);
