// Banco local descartável (PGlite); a 0027 é proposta e não é aplicada remotamente.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, afterAll, it, expect } from 'vitest';
import { storageStub } from './stub-storage';

const stub = `
create role anon nologin; create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;
` + storageStub;

const master = '00000000-0000-4000-8000-000000000001', player = '00000000-0000-4000-8000-000000000002', outro = '00000000-0000-4000-8000-000000000003';
let db: PGlite, cid: string, outraCampanha: string, darius: string, lydia: string, antes: string;
let seq = 0;
const op = () => `00000000-0000-4000-9000-${String(++seq).padStart(12, '0')}`;

async function como<T>(who: string, sql: string, params: unknown[] = []) {
  await db.exec('set role authenticated');
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [who]);
  try { return (await db.query<T>(sql, params)).rows; } finally { await db.exec('reset role'); }
}
async function rpc(who: string, fn: string, ...args: unknown[]) {
  return (await como<{ r: unknown }>(who, `select public.${fn}(${args.map((_, i) => '$' + (i + 1)).join(',')}) as r`, args))[0].r;
}
type Item = { id: string; itemId: string; quantity: number; objectId?: string; attuned?: boolean; baseItemId?: string; equipped?: boolean; origin?: string };
const draft = async (id: string) => (await db.query<{ draft: { inventory: Item[] } }>('select draft from public.character_sheets where character_id=$1', [id])).rows[0].draft;
const inv = async (id: string) => (await draft(id)).inventory;
const gravarComo = async (who: string, id: string, inventory: unknown[]) => como(who, "update public.character_sheets set draft=jsonb_set(draft,'{inventory}',$1::jsonb) where character_id=$2", [JSON.stringify(inventory), id]);
const dados = (title: string, fields: Record<string, string> = {}, category = 'discovery') => JSON.stringify({ category, systemId: 'dnd5e-2014', title, description: [{ type: 'paragraph', content: [{ type: 'text', text: 'Conteúdo de ' + title }] }], fields, sheet: [], secret: 'NOTA-PRIVADA' });
const versao = async (id: string) => (await db.query<{ version: number }>('select version from public.campaign_codex where id=$1', [id])).rows[0].version;
type Ent = { id: string; title: string; fields?: Record<string, string>; coverType?: string };
const doJogador = async (who = player) => await rpc(who, 'codex_list', cid) as Ent[];
const conhecidos = async () => await rpc(player, 'codex_known_items', cid) as string[];
const defs = async (who: string) => await rpc(who, 'codex_definitions_for', cid) as { definitionId: string; mask?: boolean; identifiesAs?: string; data: { definition: Record<string, unknown> } }[];
const objeto = (nome: string) => ({ definitionId: 'custom-desc-carta-' + op(), definition: { id: '', en: nome, nome, categoria: 'equipamento', raridade: 'mundano' } });
async function salvarCarta(nome: string, extra: Record<string, unknown> = {}, fields: Record<string, string> = { type: 'Carta' }) {
  const o = objeto(nome); o.definition.id = o.definitionId;
  return await rpc(master, 'codex_discovery_save', cid, null, 0, dados(nome, fields), JSON.stringify({ object: o, ...extra })) as string;
}
const linha = async (id: string) => (await db.query<{ object_definition_id: string; object_instance: string }>('select object_definition_id,object_instance from public.campaign_codex where id=$1', [id])).rows[0];

beforeAll(async () => {
  db = new PGlite(); await db.exec(stub);
  const arquivos = readdirSync(join(__dirname, 'migrations')).filter(x => x.endsWith('.sql')).sort();
  for (const f of arquivos.filter(f => f < '0027')) await db.exec(readFileSync(join(__dirname, 'migrations', f), 'utf8'));
  await db.query('insert into auth.users(id,email) values($1,$2),($3,$4),($5,$6)', [master, 'm@example.invalid', player, 'p@example.invalid', outro, 'o@example.invalid']);
  cid = await rpc(master, 'create_campaign', 'Teste', '') as string;
  for (const u of [player, outro]) await rpc(u, 'join_campaign', await rpc(master, 'create_invite', cid, 10, 7));
  outraCampanha = await rpc(outro, 'create_campaign', 'Outra', '') as string;
  const real = { mode: 'real' };
  const meta = JSON.stringify({ identidadePublica: { settings: { imageUrl: null, title: '', name: real, surname: real, race: real, characterClass: real, level: real, description: '' }, card: { imageUrl: null, title: '', name: 'x', surname: null, race: 'x', characterClass: 'x', level: '1', description: '' } } });
  const criar = async (u: string, nome: string, inventory: unknown[] = []) => (await como<{ character_id: string }>(u, "select * from public.create_guided_character($1,'x',$2::jsonb,false,$3::jsonb)", [cid, meta, JSON.stringify({ id: 'p', name: nome, level: 3, publicLabels: {}, inventory, currentHp: 20, temporaryHp: 0 })]))[0].character_id;
  darius = await criar(player, 'Darius'); lydia = await criar(outro, 'Lydia');
  // o mestre já tinha entregado um item identificado antes da 0027
  await rpc(master, 'codex_grant_item', cid, darius, 'bag-of-holding', 1, null, op());
  antes = JSON.stringify([await doJogador(), await inv(darius)]);
  await db.exec(readFileSync(join(__dirname, 'migrations', '0027_descobertas_itens.sql'), 'utf8'));
}, 120000);
afterAll(async () => { await db?.close(); });

it('aplicar não muda registros nem inventários; o que o jogador já tinha passa a ser conhecido', async () => {
  expect(JSON.stringify([await doJogador(), await inv(darius)])).toBe(antes);
  expect(await conhecidos()).toContain('bag-of-holding');
});
it('o jogador não acrescenta item mágico sozinho; o mundano continua liberado', async () => {
  const atual = await inv(darius);
  for (const itemId of ['ring-of-protection', 'potion-of-healing-common']) await expect(gravarComo(player, darius, [...atual, { id: 'x-' + itemId, itemId, quantity: 1 }])).rejects.toThrow(/item_nao_autorizado/);
  await gravarComo(player, darius, [...atual, { id: 'corda', itemId: 'abacus', quantity: 1 }]);
  await expect(rpc(player, 'codex_item_knowledge_set', cid, 'ring-of-protection', true)).rejects.toThrow(/sem_permissao/);
  await expect(como(player, 'select * from public.campaign_known_items')).rejects.toThrow(/permission denied/);
  await expect(rpc(outro, 'codex_known_items', outraCampanha)).resolves.toEqual([]);
});
it('descoberta física: registro, objeto, autoria e entrega numa só operação, sem gravação parcial', async () => {
  const npc = await rpc(master, 'codex_save', cid, null, 0, dados('Aldric', {}, 'npc')) as string;
  const falha = salvarCarta('Carta quebrada', { give: { character: '00000000-0000-4000-8000-00000000dead', operation: op() } });
  await expect(falha).rejects.toThrow();
  expect((await db.query("select 1 from public.notes where title='Carta quebrada'")).rows).toHaveLength(0);
  expect((await db.query("select 1 from public.campaign_definitions where data#>>'{definition,nome}'='Carta quebrada'")).rows).toHaveLength(0);
  const carta = await salvarCarta('Carta lacrada', { people: { author: npc }, coverType: 'Documento', give: { character: darius, operation: op() } }, { type: 'Carta', recipient: 'Um velho amigo' });
  const l = await linha(carta);
  expect(l.object_instance).toBeTruthy();
  expect((await inv(darius)).filter(i => i.objectId === l.object_instance)).toHaveLength(1);
  const vinculos = await rpc(master, 'codex_links_for', cid, npc) as { relation: string; targetId: string }[];
  expect(vinculos).toEqual([expect.objectContaining({ relation: 'Escreveu', targetId: carta })]);
  // escondida: o jogador não vê o registro, o autor, a capa nem a ligação pelo inventário
  expect((await doJogador()).map(e => e.id)).not.toContain(carta);
  expect(await rpc(player, 'codex_objects_for', cid)).toEqual([]);
  // revelar a carta não revela o autor nem o vínculo
  await rpc(master, 'codex_knowledge_set', cid, carta, await versao(carta), 'descoberta', '{name,description,type}', '{}', null);
  const vista = (await doJogador()).find(e => e.id === carta)!;
  expect(vista.fields).toEqual({ type: 'Carta' });
  expect(vista.coverType).toBe('Documento');
  expect(JSON.stringify([vista, await rpc(player, 'codex_links_for', cid, carta)])).not.toMatch(/Aldric"|velho amigo|NOTA-PRIVADA|objectInstance/);
  expect(await rpc(player, 'codex_objects_for', cid)).toEqual([expect.objectContaining({ objectId: l.object_instance, entryId: carta })]);
  // trocar o autor não duplica; remover pela outra ponta limpa o campo
  const outroNpc = await rpc(master, 'codex_save', cid, null, 0, dados('Corvo', {}, 'npc')) as string;
  await rpc(master, 'codex_discovery_person', cid, carta, 'author', outroNpc);
  await rpc(master, 'codex_discovery_person', cid, carta, 'author', outroNpc);
  expect((await db.query("select 1 from public.codex_links where source_id=$1 and kind='author'", [carta])).rows).toHaveLength(1);
  await expect(rpc(player, 'codex_discovery_person', cid, carta, 'author', null)).rejects.toThrow(/sem_permissao/);
});
it('o objeto é aquele exemplar: entrega, transferência, saque e posse; o jogador não copia a marca', async () => {
  const a = await salvarCarta('Carta A'), b = await salvarCarta('Carta B');
  await rpc(master, 'codex_object_give', cid, a, darius, null, op());
  const donos = async (id: string) => ((await rpc(master, 'codex_holders', cid, id)) as { id: string }[]).map(x => x.id);
  expect(await donos(a)).toEqual([darius]); expect(await donos(b)).toEqual([]);
  const marca = (await linha(a)).object_instance;
  const item = (await inv(darius)).find(i => i.objectId === marca)!;
  const atual = await inv(darius);
  await expect(gravarComo(player, darius, [...atual, { ...item, id: 'copia' }])).rejects.toThrow(/item_nao_autorizado/);
  await expect(gravarComo(player, darius, atual.map(i => i.id === item.id ? { id: i.id, itemId: i.itemId, quantity: 1 } : i))).rejects.toThrow(/item_nao_autorizado/);
  await rpc(player, 'transferir_item', darius, lydia, item.id, 1, op());
  expect(await donos(a)).toEqual([lydia]);
  // mover pelo mestre: o objeto sai de onde estiver e nunca duplica; vale para o inventário de um NPC (saque)
  const npc = await rpc(master, 'codex_save', cid, null, 0, dados('Bandido', {}, 'npc')) as string;
  await rpc(master, 'codex_object_give', cid, a, npc, null, op());
  expect(await donos(a)).toEqual([npc]);
  expect((await inv(lydia)).some(i => i.objectId === marca)).toBe(false);
  await rpc(master, 'codex_object_give', cid, a, darius, null, op());
  expect(await donos(a)).toEqual([darius]);
  // revelada a posse, o jogador vê quem ele pode conhecer; destruído o objeto, a descoberta permanece
  await rpc(master, 'codex_knowledge_set', cid, a, await versao(a), 'descoberta', '{name,holders}', '{}', null);
  expect(((await rpc(player, 'codex_holders', cid, a)) as { id: string }[]).length).toBeLessThanOrEqual(1);
  await gravarComo(player, darius, (await inv(darius)).filter(i => i.objectId !== marca));
  expect(await donos(a)).toEqual([]);
  expect((await doJogador()).map(e => e.id)).toContain(a);
});
it('registrar pelo inventário marca o exemplar existente, sem criar outro', async () => {
  await rpc(master, 'codex_grant_item', cid, lydia, 'longsword', 2, null, op());
  const pilha = (await inv(lydia)).find(i => i.itemId === 'longsword')!;
  const registro = await rpc(master, 'codex_discovery_save', cid, null, 0, dados('Espada da linhagem', { type: 'Objeto relevante' }), '{}') as string;
  await rpc(master, 'codex_object_attach', cid, registro, lydia, pilha.id);
  const espadas = (await inv(lydia)).filter(i => i.itemId === 'longsword');
  expect(espadas.reduce((n, i) => n + i.quantity, 0)).toBe(2);
  expect(espadas.filter(i => i.objectId)).toHaveLength(1);
  const marcada = espadas.find(i => i.objectId)!;
  const segundo = await rpc(master, 'codex_discovery_save', cid, null, 0, dados('Outra', { type: 'Objeto relevante' }), '{}') as string;
  await expect(rpc(master, 'codex_object_attach', cid, segundo, lydia, marcada.id)).rejects.toThrow(/objeto_ja_registrado/);
  await expect(rpc(outro, 'codex_object_attach', cid, segundo, lydia, marcada.id)).rejects.toThrow(/sem_permissao/);
});
it('item mágico não identificado: nada da identidade verdadeira chega ao jogador; identificar vale só para o exemplar', async () => {
  const mascara = JSON.stringify({ nome: 'Anel desconhecido', descricao: 'Um anel de prata.' });
  await rpc(master, 'codex_grant_item', cid, darius, 'ring-of-protection', 1, mascara, op());
  await rpc(master, 'codex_grant_item', cid, lydia, 'ring-of-protection', 1, mascara, op());
  const meu = (await inv(darius)).find(i => i.itemId.startsWith('unid-'))!, dela = (await inv(lydia)).find(i => i.itemId.startsWith('unid-'))!;
  expect(meu.itemId).not.toBe(dela.itemId);
  expect(await conhecidos()).not.toContain('ring-of-protection');
  expect(JSON.stringify([await draft(darius), await defs(player)])).not.toContain('ring-of-protection');
  await expect(rpc(player, 'codex_attune', darius, meu.id, true, op())).rejects.toThrow(/item_nao_identificado/);
  await expect(rpc(outro, 'codex_identify_instance', darius, meu.id, op())).rejects.toThrow(/ficha_nao_encontrada/);
  const repetida = op();
  await rpc(player, 'codex_identify_instance', darius, meu.id, repetida);
  await rpc(player, 'codex_identify_instance', darius, meu.id, repetida);
  expect((await inv(darius)).find(i => i.id === meu.id)!.itemId).toBe('ring-of-protection');
  expect((await inv(lydia)).find(i => i.id === dela.id)!.itemId).toBe(dela.itemId);
  expect(await conhecidos()).toContain('ring-of-protection');
  // o conhecimento permanece depois da perda
  await gravarComo(player, darius, (await inv(darius)).filter(i => i.id !== meu.id));
  expect(await conhecidos()).toContain('ring-of-protection');
});
it('arma não identificada leva só a parte mundana; chaves a mais são recusadas', async () => {
  const base = { categoria: 'arma', arma: { categoria: 'martial', alcance: 'melee', propriedades: ['versatile'], dano: { dado: '1d8', tipo: 'slashing' } } };
  await expect(rpc(master, 'codex_grant_item', cid, darius, 'flame-tongue', 1, JSON.stringify({ nome: 'Espada', base: { ...base, raridade: 'rare' } }), op())).rejects.toThrow(/operacao_invalida/);
  await rpc(master, 'codex_grant_item', cid, darius, 'flame-tongue', 2, JSON.stringify({ nome: 'Espada desconhecida', base, baseItemId: 'longsword' }), op());
  const espadas = (await inv(darius)).filter(i => i.baseItemId === 'longsword');
  expect(new Set(espadas.map(i => i.itemId)).size).toBe(2);
  const minhas = (await defs(player)).filter(d => d.mask && d.data.definition.nome === 'Espada desconhecida');
  expect(minhas[0].data.definition).toMatchObject({ categoria: 'arma', raridade: 'mundano' });
  expect(JSON.stringify(minhas)).not.toMatch(/flame-tongue|identifiesAs/);
});
it('sintonização: pela função, no máximo três, sem cópia repetida, e não acompanha a transferência', async () => {
  for (const id of ['cloak-of-protection', 'cloak-of-protection', 'amulet-of-health', 'boots-of-speed', 'headband-of-intellect']) await rpc(master, 'codex_grant_item', cid, lydia, id, 1, null, op());
  const de = async (itemId: string) => (await inv(lydia)).filter(i => i.itemId === itemId);
  const [capa, capa2] = await de('cloak-of-protection');
  // escrever a marca direto na ficha não vale, nem para o dono nem para o mestre
  const forjada = async () => (await inv(lydia)).map(i => i.id === capa.id ? { ...i, attuned: true } : i);
  await expect(gravarComo(outro, lydia, await forjada())).rejects.toThrow(/item_nao_autorizado/);
  await gravarComo(master, lydia, await forjada());
  expect((await de('cloak-of-protection'))[0].attuned).toBeUndefined();
  const sintonizar = (id: string, v = true) => rpc(outro, 'codex_attune', lydia, id, v, op());
  await sintonizar(capa.id);
  await expect(sintonizar(capa2.id)).rejects.toThrow(/sintonia_repetida/);
  await sintonizar((await de('amulet-of-health'))[0].id);
  await sintonizar((await de('boots-of-speed'))[0].id);
  await expect(sintonizar((await de('headband-of-intellect'))[0].id)).rejects.toThrow(/limite_sintonia/);
  await sintonizar((await de('boots-of-speed'))[0].id, false);
  await sintonizar((await de('headband-of-intellect'))[0].id);
  // equipar e salvar a ficha preserva a sintonização; transferir não a leva
  await gravarComo(outro, lydia, (await inv(lydia)).map(i => ({ ...i, equipped: true })));
  expect((await de('cloak-of-protection')).filter(i => i.attuned)).toHaveLength(1);
  await rpc(outro, 'transferir_item', lydia, darius, capa.id, 1, op());
  expect((await inv(darius)).find(i => i.itemId === 'cloak-of-protection')!.attuned).toBeUndefined();
});
it('o inventário de um NPC nunca guarda a sintonização, mas guarda a marca do objeto e a base', async () => {
  const npc = await rpc(master, 'codex_save', cid, null, 0, dados('Guarda', {}, 'npc')) as string;
  await rpc(master, 'codex_npc_inventory_save', cid, npc, 0, '[]', '{}');
  await db.query("update public.codex_npc_inventory set items=$1::jsonb where note_id=$2", [JSON.stringify([{ id: 'a', itemId: 'ring-of-protection', quantity: 1, attuned: true, objectId: 'm', baseItemId: 'longsword' }]), npc]);
  const items = (await db.query<{ items: unknown }>('select items from public.codex_npc_inventory where note_id=$1', [npc])).rows[0].items;
  expect(items).toEqual([{ id: 'a', itemId: 'ring-of-protection', quantity: 1, objectId: 'm', baseItemId: 'longsword' }]);
});
it('imagens padrão: por campanha, só o mestre altera, e é possível restaurar', async () => {
  const img = 'data:image/webp;base64,UklGRg==';
  await expect(rpc(player, 'codex_discovery_image_set', cid, 'Carta', img)).rejects.toThrow(/sem_permissao/);
  await expect(rpc(master, 'codex_discovery_image_set', cid, 'Carta', 'https://exemplo.invalid/x.png')).rejects.toThrow();
  await rpc(master, 'codex_discovery_image_set', cid, 'Carta', img);
  await rpc(master, 'codex_discovery_image_set', cid, 'Mapa', img);
  expect(await rpc(player, 'codex_discovery_images', cid)).toEqual({ Carta: img, Mapa: img });
  await expect(rpc(player, 'codex_discovery_images', outraCampanha)).rejects.toThrow(/sem_permissao/);
  await rpc(master, 'codex_discovery_image_set', cid, 'Carta', null);
  expect(await rpc(player, 'codex_discovery_images', cid)).toEqual({ Mapa: img });
  await rpc(master, 'codex_discovery_image_set', cid, null, null);
  expect(await rpc(player, 'codex_discovery_images', cid)).toEqual({});
});
it('a reversão recusa apagar dados que dependem da 0027', async () => {
  await expect(db.exec(readFileSync(join(__dirname, 'rollback', '0027_descobertas_itens_down.sql'), 'utf8'))).rejects.toThrow(/reversao_recusada/);
  await db.exec('rollback');
});
it('numa base sem dados novos a reversão volta às funções anteriores', async () => {
  const limpa = new PGlite(); await limpa.exec(stub);
  const arquivos = readdirSync(join(__dirname, 'migrations')).filter(x => x.endsWith('.sql')).sort();
  for (const f of arquivos.filter(f => f < '0028')) await limpa.exec(readFileSync(join(__dirname, 'migrations', f), 'utf8'));
  await limpa.exec(readFileSync(join(__dirname, 'rollback', '0027_descobertas_itens_down.sql'), 'utf8'));
  expect((await limpa.query("select 1 from pg_proc where proname in ('codex_attune','codex_discovery_save')")).rows).toHaveLength(0);
  await limpa.close();
}, 120000);
