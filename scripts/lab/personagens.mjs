// Laboratório local: cria aventureiros publicados (fichas guiadas válidas) na Campanha de Laboratório,
// para testar Iniciativa, distribuição etc. com um grupo do tamanho de uma mesa real. Idempotente pelo nome.
// Uso: node scripts/lab/personagens.mjs [quantidade=7]   (depois de preparar.mjs)
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {localOrigin} from '../alpha/local-only.mjs';

const contas = JSON.parse(await readFile('/tmp/compendio-lab/contas.json', 'utf8'));
const origin = localOrigin(contas.url), n = Math.max(1, Math.min(12, Number(process.argv[2] ?? 7)));
async function api(path, {token, method = 'GET', body} = {}) {
  const r = await fetch(origin + path, {method, headers: {apikey: contas.anonKey, Authorization: `Bearer ${token || contas.anonKey}`, 'Content-Type': 'application/json', Prefer: 'return=representation'}, body: body === undefined ? undefined : JSON.stringify(body)});
  const text = await r.text();
  if (!r.ok) throw new Error(`${method} ${path.split('?')[0]}: ${r.status} ${text.slice(0, 300)}`);
  try { return JSON.parse(text); } catch { return text; }
}
const token = (await api('/auth/v1/token?grant_type=password', {method: 'POST', body: {email: contas.jogador.email, password: contas.jogador.senha}})).access_token;
const nomes = ['Aldric', 'Brina', 'Caius', 'Dara', 'Elowen', 'Fenwick', 'Galen', 'Hesper', 'Isolde', 'Joran', 'Kael', 'Lysa'];
const classes = ['fighter', 'wizard', 'rogue', 'cleric', 'ranger', 'bard', 'paladin', 'barbarian', 'warlock', 'druid', 'monk', 'sorcerer'];
const existentes = new Set((await api(`/rest/v1/character_sheets?campaign_id=eq.${contas.campanha}&select=nome:draft->>name`, {token})).map(x => x.nome));
let criados = 0;
for (let i = 0; i < n; i++) {
  const name = nomes[i];
  if (existentes.has(name)) continue;
  const meta = {identidadePublica: {settings: {imageUrl: null, title: '', name: {mode: 'real'}, surname: {mode: 'real'}, race: {mode: 'real'}, characterClass: {mode: 'real'}, description: ''},
    card: {imageUrl: null, title: '', name, surname: null, race: null, characterClass: null, description: ''}}};
  const draft = {id: randomUUID(), name, ruleset: '5e-2014', catalogueVersion: 'character-srd-2014-v2', classId: classes[i], raceId: 'human', backgroundId: 'acolyte', level: 3,
    baseAbilities: {str: 12, dex: 10 + (i % 6), con: 14, int: 10, wis: 12, cha: 10}, decisions: [], inventory: [], currentHp: 20, temporaryHp: 0, spentResources: {}};
  await api('/rest/v1/rpc/create_guided_character', {token, method: 'POST', body: {p_campaign_id: contas.campanha, p_title: name, p_meta: meta, p_publish: true, p_draft: draft}});
  criados++;
}
console.log(`${criados} aventureiro(s) criado(s); ${existentes.size} já existiam.`);
