// Laboratório local: simula uma sessão de jogo com o MESTRE + 7 JOGADORES conectados ao mesmo tempo, cada um num navegador
// de verdade (o app servido em localhost), e mede o tráfego que o app puxa do Supabase (REST, Auth, Storage e Realtime).
// Enquanto os navegadores ficam nas telas de uma sessão (mestre na Iniciativa/Encontros, jogadores na Ficha), um "roteiro"
// fora dos navegadores faz o que acontece na mesa: jogadores alteram PV, o mestre grava o combate e edita o Compêndio.
// Uso: node scripts/lab/carga.mjs [minutos=10] [saida.json]   (depois de subir.sh, preparar.mjs, povoar.mjs, entrar.mjs --todos e do vite)
// O resultado mostra os bytes por rota e a projeção para uma sessão de 4 horas. Só fala com 127.0.0.1/localhost.
import {readFile, writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createClient} from '@supabase/supabase-js';
import {localOrigin} from '../alpha/local-only.mjs';

const minutos = Number(process.argv[2] ?? 10), saida = process.argv[3];
const base = process.env.LAB_APP ?? 'http://localhost:5180/compendio-5e/';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(base)) throw new Error('Só o app local é permitido aqui.');
const status = JSON.parse(await readFile('/tmp/compendio-lab/status.json', 'utf8'));
const contas = JSON.parse(await readFile('/tmp/compendio-lab/contas.json', 'utf8'));
const origin = localOrigin(status.API_URL), cid = contas.campanha;
const papeis = ['mestre', ...contas.jogadores.map((_, i) => `jogador${i + 1}`)];

// ---- medição: tudo que cada navegador recebe do Supabase ----
const rotas = new Map(); let ws = {n: 0, b: 0}; const inicio = Date.now();
const rota = r => r.method() + ' ' + new URL(r.url()).pathname.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, ':id');
function anotar(chave, bytes) { const e = rotas.get(chave) ?? {n: 0, b: 0}; e.n++; e.b += bytes; rotas.set(chave, e); }

const menu = (p, rotulo) => p.locator(`nav [title="${rotulo}"], aside [title="${rotulo}"], [aria-label="${rotulo}"]`).first();
const exe = process.env.PW_EXEC || undefined;
const browser = await chromium.launch(exe ? {executablePath: exe} : {});
const paginas = [];
for (const papel of papeis) {
  const ctx = await browser.newContext({storageState: `/tmp/compendio-lab/${papel}.json`, viewport: {width: 1280, height: 800}});
  const p = await ctx.newPage();
  p.on('requestfinished', async r => {
    if (!r.url().startsWith(origin) || r.url().includes('/realtime/')) return;
    const s = await r.sizes().catch(() => null);
    anotar(rota(r), (s?.responseBodySize ?? 0) + (s?.responseHeadersSize ?? 0));
  });
  p.on('websocket', w => { if (w.url().startsWith(origin.replace('http', 'ws'))) w.on('framereceived', f => { ws.n++; ws.b += typeof f.payload === 'string' ? Buffer.byteLength(f.payload) : f.payload.length; }); });
  await p.goto(base);
  await p.getByText('Campanha de Laboratório').first().waitFor({timeout: 30000});
  if (papel === 'mestre') { await menu(p, 'Encontros').click(); await p.waitForTimeout(1500); await menu(p, 'Iniciativa').click(); }
  else await menu(p, 'Ficha').click();
  paginas.push({papel, p});
}
console.log(`${paginas.length} navegadores abertos; carga inicial ${kb(total())} KB. Simulando ${minutos} min de sessão...`);
const carga = total(); rotas.clear(); ws = {n: 0, b: 0};
const t0 = Date.now();

// ---- a mesa: escritas que acontecem durante uma sessão (fora dos navegadores, não entram na medição) ----
const cliente = async conta => {
  const c = createClient(origin, status.ANON_KEY, {auth: {persistSession: false, autoRefreshToken: false}});
  const {error} = await c.auth.signInWithPassword({email: conta.email, password: conta.senha});
  if (error) throw error;
  return c;
};
const mestre = await cliente(contas.mestre), jogadores = await Promise.all(contas.jogadores.map(cliente));
const fichas = await Promise.all(jogadores.map(async (c, i) => (await c.from('character_sheets').select('character_id').eq('campaign_id', cid).eq('owner_id', contas.jogadores[i].id).single()).data.character_id));
const canal = mestre.channel(`conhecimento:${cid}`); await new Promise(ok => canal.subscribe(s => s === 'SUBSCRIBED' && ok()));
let combate = (await mestre.from('campaign_combats').select('version').eq('campaign_id', cid).maybeSingle()).data?.version ?? 0;
const estadoCombate = rodada => ({combatentes: [
  ...contas.jogadores.map((_, i) => ({id: `pj${i}`, nome: `Herói ${i + 1}`, iniciativa: 20 - i, lado: 'aliado'})),
  ...Array.from({length: 6}, (_, i) => ({id: `o${i}`, nome: `Ogro ${i + 1}`, iniciativa: 12 - i, lado: 'inimigo', pv: 59 - rodada % 50, pvMax: 59, ca: 11}))], turno: 'pj0', rodada});
const acoes = {escritas: 0, falhas: 0};
const contar = async f => { try { const r = await f(); if (r?.error) throw r.error; acoes.escritas++; } catch (e) { acoes.falhas++; if (acoes.falhas < 4) console.log('falha no roteiro:', e.message ?? e); } };
const relogios = [
  // um jogador muda o PV a cada 20 s (dano, cura)
  setInterval(() => { const i = Math.floor(Math.random() * jogadores.length); void contar(() => jogadores[i].rpc('alterar_vitais', {p_character_id: fichas[i], p_acao: {tipo: 'dano', valor: 1}, p_operacao: crypto.randomUUID()})); }, 20_000),
  // o mestre grava o combate (turno, PV dos monstros) a cada 15 s
  setInterval(() => void contar(async () => {
    const r = combate === 0 ? await mestre.from('campaign_combats').insert({campaign_id: cid, state: estadoCombate(combate), version: 1}).select('version').single()
      : await mestre.from('campaign_combats').update({state: estadoCombate(combate), version: combate + 1}).eq('campaign_id', cid).eq('version', combate).select('version').single();
    if (r.data) combate = r.data.version; else combate = (await mestre.from('campaign_combats').select('version').eq('campaign_id', cid).single()).data.version;
    return r;
  }), 15_000),
  // o mestre edita/revela algo no Compêndio a cada 2 min (o app avisa os outros pelo canal "mudou")
  setInterval(() => void contar(async () => {
    const lista = (await mestre.rpc('codex_list', {p_campaign: cid})).data, e = lista[Math.floor(Math.random() * lista.length)];
    const r = await mestre.rpc('codex_save', {p_campaign: cid, p_entry: e.id, p_version: e.version, p_data: {category: e.category, title: e.title, description: e.description ?? [], fields: e.fields ?? {}}});
    await canal.send({type: 'broadcast', event: 'mudou', payload: {}});
    return r;
  }), 120_000),
];
// cada pessoa também navega um pouco (abre outra tela e volta) a cada ~3 min
const telas = {mestre: ['Personagens', 'Locais', 'Encontros', 'Iniciativa'], jogador: ['Personagens', 'Bestiário', 'Ficha']};
const navegar = setInterval(() => { for (const {papel, p} of paginas) if (Math.random() < 1 / 6) { const l = telas[papel === 'mestre' ? 'mestre' : 'jogador']; void menu(p, l[Math.floor(Math.random() * l.length)]).click({timeout: 5000}).catch(() => {}); } }, 30_000);

while (Date.now() - t0 < minutos * 60_000) { await new Promise(r => setTimeout(r, 30_000)); process.stdout.write(`  ${Math.round((Date.now() - t0) / 60000)} min: ${kb(total())} KB REST, ${kb(ws.b)} KB realtime\n`); }
relogios.forEach(clearInterval); clearInterval(navegar);
const decorrido = (Date.now() - t0) / 60000, rest = total(), fator = 240 / decorrido;
const linhas = [...rotas].sort((a, b) => b[1].b - a[1].b);
console.log(`\nSessão simulada: ${decorrido.toFixed(1)} min, ${papeis.length} pessoas, ${acoes.escritas} escritas da mesa (${acoes.falhas} falhas).`);
console.log('chamadas      KB  rota');
for (const [k, e] of linhas.slice(0, 25)) console.log(String(e.n).padStart(8), String(kb(e.b)).padStart(7), ' ', k);
console.log(`\nREST/Auth/Storage: ${kb(rest)} KB em ${decorrido.toFixed(1)} min (+ ${kb(carga)} KB ao abrir o app) · Realtime ${kb(ws.b)} KB (${ws.n} mensagens)`);
console.log(`Projeção para 4 h: ${(rest * fator / 1048576).toFixed(1)} MB REST + ${(ws.b * fator / 1048576).toFixed(1)} MB Realtime`);
if (saida) await writeFile(saida, JSON.stringify({minutos: decorrido, pessoas: papeis.length, carga, rest, realtime: ws, escritas: acoes, rotas: Object.fromEntries(linhas)}, null, 2));
await browser.close(); await mestre.removeAllChannels(); process.exit(0);
function total() { let t = 0; for (const e of rotas.values()) t += e.b; return t; }
function kb(b) { return Math.round(b / 1024); }
