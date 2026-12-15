// Laboratório: gera uma chave do assistente para o mestre de teste e exercita o conector inteiro
// (núcleo empacotado → PostgREST → assistant_call → funções do app) no Supabase local.
// Uso: node scripts/assistente/empacotar.mjs && node scripts/lab/assistente.mjs
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {localOrigin} from '../alpha/local-only.mjs';
import {atenderHttp, chamarPorRest} from '../../supabase/functions/assistente/nucleo.gen.js';

const c = JSON.parse(await readFile('/tmp/compendio-lab/contas.json', 'utf8'));
const url = localOrigin(c.url);
const rest = async (path, token, body) => {
  const r = await fetch(url + path, {method: body ? 'POST' : 'GET', headers: {apikey: c.anonKey, Authorization: 'Bearer ' + (token ?? c.anonKey), 'Content-Type': 'application/json'}, body: body && JSON.stringify(body)});
  const t = await r.text(); return {ok: r.ok, data: t ? JSON.parse(t) : null};
};
const login = async who => (await rest('/auth/v1/token?grant_type=password', null, {email: c[who].email, password: c[who].senha})).data.access_token;
const mestre = await login('mestre'), jogador = await login('jogador');

let ok = 0; const passo = (n) => { ok++; console.log('PASS', n); };
assert.equal((await rest('/rest/v1/rpc/assistant_key_create', jogador, {p_campaign: c.campanha, p_name: 'x'})).ok, false); passo('jogador não gera chave');
const chave = (await rest('/rest/v1/rpc/assistant_key_create', mestre, {p_campaign: c.campanha, p_name: 'Laboratório'})).data;
assert.match(chave, /^cmp_[0-9a-f]{64}$/); passo('mestre gera chave');

let n = 0;
const mcp = async (method, params, k = chave) => (await atenderHttp(chamarPorRest(url, c.anonKey, k), {jsonrpc: '2.0', id: ++n, method, params})).corpo;
const tool = async (name, args, k) => { const r = (await mcp('tools/call', {name, arguments: args}, k)).result; const t = r.content[0].text; return {erro: !!r.isError, t, j: (() => { try { return JSON.parse(t); } catch { return null; } })()}; };

assert.equal((await mcp('initialize', {protocolVersion: '2025-06-18'})).result.serverInfo.name, 'compendio-5e-assistente'); passo('initialize');
assert.equal((await mcp('tools/list')).result.tools.length, 7); passo('tools/list');
assert.equal((await tool('ver_campanha', {})).j.campanha.nome, 'Campanha de Laboratório'); passo('ver_campanha');
assert.ok((await tool('formato_da_ficha', {tipo: 'monster'})).j.properties.atributos); passo('formato_da_ficha');

const ogro = await tool('salvar_monstro', {registrar: true, ficha: {nome: 'Ogro Chefe do Laboratório', tipo: 'giant', tamanho: 'large', nd: 3, xp: 700, ca: 13, pv: 85, dadosVida: '9d10+36',
  atributos: {str: 20, dex: 8, con: 18, int: 7, wis: 9, cha: 10}, idiomas: 'Comum, Gigante', acoes: [{n: 'Clava grande', t: 'Ataque corpo a corpo com arma: +7 para atingir, alcance 1,5 m. Acerto: 18 (3d8 + 5) de dano de concussão.'}]}});
assert.equal(ogro.erro, false, ogro.t); assert.match(ogro.j.definitionId, /^custom-/); assert.ok(ogro.j.pagina.id); passo('salvar_monstro + página no Bestiário');
const ruim = await tool('salvar_monstro', {ficha: {nome: 'X', tamanho: 'enorme-demais'}});
assert.ok(ruim.erro && ruim.t.includes('tamanho')); passo('ficha inválida é recusada com explicação');
const edit = await tool('salvar_monstro', {definitionId: ogro.j.definitionId, versao: 1, ficha: {...(await tool('ler_criacao', {tipo: 'monster', definitionId: ogro.j.definitionId})).j.dados.definition, pv: 90}});
assert.equal(edit.j.versao, 2, edit.t); passo('editar monstro com versão');
assert.ok((await tool('salvar_monstro', {definitionId: ogro.j.definitionId, versao: 1, ficha: {nome: 'Velho'}})).t.includes('alterou')); passo('versão antiga é recusada');
assert.ok((await tool('salvar_monstro', {definitionId: 'goblin', ficha: {nome: 'Goblin alterado'}})).erro); passo('não altera o catálogo padrão');

const espada = await tool('salvar_item', {registrar: true, descricao: 'Lâmina forjada no laboratório.', ficha: {nome: 'Espada do Laboratório', categoria: 'magico', raridade: 'rare', sintonia: true}});
assert.equal(espada.erro, false, espada.t); passo('salvar_item + página');

const npc = await tool('salvar_pagina', {categoria: 'npc', titulo: 'Bartolomeu, o Taverneiro', texto: 'Dono da taverna.\n\n## Segredo\nDeve dinheiro à guilda.', campos: {occupation: 'Taverneiro', personality: 'Desconfiado'}, segredo: 'É espião.'});
assert.equal(npc.erro, false, npc.t); passo('salvar_pagina (NPC)');
const lido = (await tool('ler_pagina', {id: npc.j.id})).j;
assert.equal(lido.campos.occupation, 'Taverneiro'); assert.equal(lido.segredo, 'É espião.'); passo('ler_pagina');
assert.equal((await tool('salvar_pagina', {id: npc.j.id, versao: lido.versao, categoria: 'npc', titulo: 'Bartolomeu', campos: {age: '52'}})).erro, false); passo('editar NPC preserva campos');
assert.equal((await tool('ler_pagina', {id: npc.j.id})).j.campos.occupation, 'Taverneiro'); passo('campos antigos preservados');

const doJogador = await rest('/rest/v1/rpc/codex_list', jogador, {p_campaign: c.campanha});
assert.equal(JSON.stringify(doJogador.data).includes('Bartolomeu') || JSON.stringify(doJogador.data).includes('Ogro'), false); passo('jogador não vê nada criado');

assert.ok((await tool('ver_campanha', {}, 'cmp_' + '0'.repeat(64))).t.includes('inválida')); passo('chave falsa recusada');
const [{id}] = (await rest('/rest/v1/rpc/assistant_keys', mestre, {p_campaign: c.campanha})).data.filter(k => k.nome === 'Laboratório');
await rest('/rest/v1/rpc/assistant_key_revoke', mestre, {p_campaign: c.campanha, p_id: id});
assert.ok((await tool('ver_campanha', {})).t.includes('inválida')); passo('chave revogada para de funcionar');
console.log(`\n${ok} verificações passaram.`);
