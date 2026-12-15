// Laboratório local: povoa a "Campanha de Laboratório" com o VOLUME da campanha real (medido em produção em 15/12/2026:
// 54 registros do Compêndio ≈ 89 KB para o mestre, 8 fichas ≈ 70 KB, encontros ≈ 56 KB) e cria 7 jogadores com ficha.
// Só fala com 127.0.0.1. Uso: node scripts/lab/povoar.mjs  (depois de subir.sh e preparar.mjs)
import {readFile, writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {localOrigin} from '../alpha/local-only.mjs';

const status = JSON.parse(await readFile('/tmp/compendio-lab/status.json', 'utf8'));
const contas = JSON.parse(await readFile('/tmp/compendio-lab/contas.json', 'utf8'));
const origin = localOrigin(status.API_URL), cid = contas.campanha;
async function api(path, {token, method = 'GET', body, admin = false} = {}) {
  const key = admin ? status.SERVICE_ROLE_KEY : status.ANON_KEY;
  const r = await fetch(origin + path, {method, headers: {apikey: key, Authorization: `Bearer ${token || key}`, 'Content-Type': 'application/json', Prefer: 'return=representation'}, body: body === undefined ? undefined : JSON.stringify(body)});
  const text = await r.text();
  if (!r.ok) throw new Error(`${method} ${path.split('?')[0]}: ${r.status} ${text.slice(0, 300)}`);
  try { return JSON.parse(text); } catch { return text; }
}
const rpc = (nome, token, body) => api('/rest/v1/rpc/' + nome, {token, method: 'POST', body});
const entrar = async (email, senha) => (await api('/auth/v1/token?grant_type=password', {method: 'POST', body: {email, password: senha}})).access_token;
const senha = contas.mestre.senha;
const mestre = await entrar(contas.mestre.email, senha);

// 7 jogadores (o "jogador" do preparar.mjs é o primeiro)
const existentes = (await api('/auth/v1/admin/users?per_page=200', {admin: true})).users ?? [];
const jogadores = [{...contas.jogador}];
for (let i = 2; i <= 7; i++) {
  const email = `jogador${i}@lab.example.test`, antigo = existentes.find(u => u.email === email);
  if (antigo) await api('/auth/v1/admin/users/' + antigo.id, {admin: true, method: 'PUT', body: {password: senha}});
  else await api('/auth/v1/admin/users', {admin: true, method: 'POST', body: {email, password: senha, email_confirm: true}});
  jogadores.push({email, senha});
}
const membros = await api(`/rest/v1/campaign_members?campaign_id=eq.${cid}&select=user_id`, {token: mestre});
const codigo = await rpc('create_invite', mestre, {p_campaign_id: cid, p_max_uses: 50});
const texto = n => Array.from({length: n}, (_, i) => ({type: 'paragraph', content: [{type: 'text', text: `Parágrafo ${i + 1}: a névoa sobre Daggerford esconde o culto do Véu Negro; rumores falam de sacrifícios nas criptas e de um sacerdote que fala com os mortos.`, styles: {}}]}));
const classes = ['fighter', 'wizard', 'cleric', 'rogue', 'paladin', 'ranger', 'bard'];
for (const [i, j] of jogadores.entries()) {
  const s = await api('/auth/v1/token?grant_type=password', {method: 'POST', body: {email: j.email, password: senha}});
  j.id = s.user.id; j.token = s.access_token;
  await api(`/rest/v1/profiles?id=eq.${j.id}`, {token: j.token, method: 'PATCH', body: {display_name: `Jogador ${i + 1}`}});
  if (!membros.some(m => m.user_id === j.id)) await rpc('join_campaign', j.token, {p_code: codigo});
  const tem = await api(`/rest/v1/character_sheets?campaign_id=eq.${cid}&owner_id=eq.${j.id}&select=character_id`, {token: j.token});
  if (!tem.length) {
    const inventory = [];
    const draft = {id: randomUUID(), name: `Herói ${i + 1}`, ruleset: '5e-2014', catalogueVersion: 'character-srd-2014-v2', baseAbilities: {str: 14, dex: 12, con: 14, int: 12, wis: 12, cha: 14}, raceId: 'human', backgroundId: 'acolyte', classId: classes[i], level: 5, decisions: [], currentHp: 30, temporaryHp: 0, spentResources: {}, inventory, notes: texto(45).map(p => p.content[0].text).join('\n'), _protocolo: 2};
    await rpc('create_guided_character', j.token, {p_campaign_id: cid, p_title: draft.name, p_meta: {}, p_publish: true, p_draft: draft});
  }
}
// 54 registros do Compêndio, metade revelada aos jogadores
const ja = await rpc('codex_list', mestre, {p_campaign: cid});
const cats = ['npc', 'location', 'organization', 'discovery'];
for (let i = ja.length; i < 54; i++) {
  const category = cats[i % cats.length];
  const id = await rpc('codex_save', mestre, {p_campaign: cid, p_entry: null, p_version: 0, p_data: {category, title: `${category} ${i + 1}`, description: texto(8), secret: 'segredo do mestre '.repeat(20), fields: {history: 'História longa. '.repeat(30), rumor: 'Dizem que... '.repeat(10)}}});
  if (i % 2 === 0) {
    const e = (await rpc('codex_list', mestre, {p_campaign: cid})).find(x => x.id === id);
    await rpc('codex_reveal', mestre, {p_campaign: cid, p_entry: id, p_version: e.version, p_visible: true, p_revealed: ['name', 'description'], p_links: {}});
  }
}
// encontros ≈ 56 KB (como na campanha real)
const enc = await api(`/rest/v1/campaign_encounters?campaign_id=eq.${cid}&select=version`, {token: mestre});
if (!enc.length) {
  const encontros = Array.from({length: 14}, (_, e) => ({id: randomUUID(), nome: `Encontro ${e + 1}`, descricao: 'Uma ponte de pedra conduz à entrada da fortaleza. '.repeat(25), estado: 'preparado',
    participantes: Array.from({length: 4}, (_, p) => ({id: randomUUID(), nome: `Ogro ${p + 1}`, quantidade: 2, pv: 59, ca: 11, notas: 'Ataca quem estiver mais perto. '.repeat(10)}))}));
  await api('/rest/v1/campaign_encounters', {token: mestre, method: 'POST', body: {campaign_id: cid, state: {encontros}, version: 1}});
}
const saida = {...contas, jogadores: jogadores.map(({email, senha, id}) => ({email, senha, id}))};
await writeFile('/tmp/compendio-lab/contas.json', JSON.stringify(saida, null, 2), {mode: 0o600});
const tam = async (p, b) => JSON.stringify(await rpc(p, mestre, b)).length;
console.log(`Povoado: ${jogadores.length} jogadores; codex_list (mestre) ${await tam('codex_list', {p_campaign: cid})} B.`);
