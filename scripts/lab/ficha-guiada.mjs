// Laboratório local: dois personagens guiados fictícios para validar telas de ficha e de NPC.
//  - "Teodoro Exemplo": aventureiro do jogador de teste (história e identidade pública preenchidas).
//  - "Sofia Modelo": ficha de personagem que o mestre transformou em NPC pelo ciclo de vida.
// Idempotente (reaproveita pelo nome). Só 127.0.0.1. Uso: node scripts/lab/ficha-guiada.mjs (depois de preparar.mjs)
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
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
const jogador = await entrar(contas.jogador), mestre = await entrar(contas.mestre);
const cid = contas.campanha;
const existentes = await api(`/rest/v1/character_sheets?campaign_id=eq.${cid}&select=character_id,draft->>name`, {admin: true});
const criar = async (nome, historia) => {
  let id = existentes.find(e => e.name === nome)?.character_id;
  if (!id) [{character_id: id}] = await api('/rest/v1/rpc/create_guided_character', {token: jogador, method: 'POST',
    body: {p_campaign_id: cid, p_title: nome, p_meta: {}, p_publish: true,
      p_draft: {id: 'p', name: nome, ruleset: '5e-2014', catalogueVersion: 'character-srd-2014-v2', classId: 'fighter', raceId: 'hill-dwarf', backgroundId: 'acolyte',
      level: 3, baseAbilities: {str: 15, dex: 12, con: 14, int: 10, wis: 12, cha: 8}, decisions: [], spentResources: {}, currentHp: 28, temporaryHp: 0,
      publicLabels: {race: 'Anão da Colina', characterClass: 'Guerreiro'}, inventory: [], story: historia}}});
  return id;
};
const teodoro = await criar('Teodoro Exemplo', {ocupacao: 'Estudioso', naturalidade: 'Vale Fictício', residencia: 'Torre Falsa', historia: 'Aprendeu magia em livros emprestados.'});
const sofia = await criar('Sofia Modelo', {ocupacao: 'Curandeira', naturalidade: 'Aldeia Falsa', historia: 'Deixou a aventura para cuidar da aldeia.'});
const estados = await api('/rest/v1/rpc/character_states', {token: mestre, method: 'POST', body: {p_campaign: cid}});
if (!estados.some(s => s.id === sofia && s.state === 'npc'))
  await api('/rest/v1/rpc/character_lifecycle', {token: mestre, method: 'POST',
    body: {p_campaign: cid, p_ids: [sofia], p_action: 'npc', p_operation: randomUUID(), p_revisions: {}}});
console.log(`Teodoro Exemplo: ${teodoro}\nSofia Modelo (NPC): ${sofia}`);
