// Banco local descartável (PGlite): 0028 (itens abertos ao jogador, base mundana na entrega e no loot, imagem na aparência).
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

const ler = (...p: string[]) => readFileSync(join(__dirname, ...p), 'utf8');
const defs = async (who: string) => await rpc(who, 'codex_definitions_for', cid) as { definitionId: string; data: { definition: Record<string, unknown> } }[];
const diagnostico = async () => (await db.exec(ler('preflight', '0028_conferir.sql'))).map(r => r.rows as Record<string, unknown>[]);
const adicionar = async (who: string, id: string, itemId: string, extra: Record<string, unknown> = {}) => {
  try { await gravarComo(who, id, [...await inv(id), { id: op(), itemId, quantity: 1, equipped: false, origin: 'acquired', ...extra }]); return undefined; }
  catch (e) { return (e as Error).message; }
};
const IMAGEM = 'itens/1790b29e-e9df-4626-b465-a7b91903da65.png';
const mascara = { nome: 'Espada longa', descricao: 'Ainda não identificada.', base: { categoria: 'arma', arma: { categoria: 'martial', alcance: 'melee', propriedades: [], dano: { dado: '1d8' } }, imagem: IMAGEM }, baseItemId: 'longsword' };

beforeAll(async () => {
  db = new PGlite(); await db.exec(stub);
  const arquivos = readdirSync(join(__dirname, 'migrations')).filter(x => x.endsWith('.sql')).sort();
  for (const f of arquivos.filter(f => f < '0028')) await db.exec(readFileSync(join(__dirname, 'migrations', f), 'utf8'));
  await db.query('insert into auth.users(id,email) values($1,$2),($3,$4),($5,$6)', [master, 'm@example.invalid', player, 'p@example.invalid', outro, 'o@example.invalid']);
  cid = await rpc(master, 'create_campaign', 'Teste', '') as string;
  for (const u of [player, outro]) await rpc(u, 'join_campaign', await rpc(master, 'create_invite', cid, 10, 7));
  outraCampanha = await rpc(outro, 'create_campaign', 'Outra', '') as string;
  const real = { mode: 'real' };
  const meta = JSON.stringify({ identidadePublica: { settings: { imageUrl: null, title: '', name: real, surname: real, race: real, characterClass: real, level: real, description: '' }, card: { imageUrl: null, title: '', name: 'x', surname: null, race: 'x', characterClass: 'x', level: '1', description: '' } } });
  const criar = async (u: string, nome: string, inventory: unknown[] = []) => (await como<{ character_id: string }>(u, "select * from public.create_guided_character($1,'x',$2::jsonb,false,$3::jsonb)", [cid, meta, JSON.stringify({ id: 'p', name: nome, level: 3, publicLabels: {}, inventory, currentHp: 20, temporaryHp: 0 })]))[0].character_id;
  darius = await criar(player, 'Darius'); lydia = await criar(outro, 'Lydia');
  await gravarComo(player, darius, [{ id: 'antigo', itemId: 'torch', quantity: 3, equipped: false, origin: 'acquired' }]);
}, 120000);
afterAll(async () => { await db?.close(); });

it('o diagnóstico confere as funções, a aplicação não toca nos inventários e a 0028 não se aplica duas vezes', async () => {
  const [funcoesAntes, antesObj] = await diagnostico();
  expect(funcoesAntes.map(f => f.situacao)).toEqual(Array(4).fill('antes'));
  expect(antesObj[0]).toMatchObject({ tem_0027: true, ja_aplicada: false });
  expect(await adicionar(player, darius, 'ring-of-invisibility')).toMatch(/item_nao_autorizado/);
  const guardado = JSON.stringify(await inv(darius));
  await db.exec(ler('migrations', '0028_itens_abertos_e_base.sql'));
  expect(JSON.stringify(await inv(darius))).toBe(guardado);
  const [funcoesDepois, depoisObj] = await diagnostico();
  expect(funcoesDepois.map(f => f.situacao)).toEqual(Array(4).fill('depois'));
  expect(depoisObj[0]).toMatchObject({ ja_aplicada: true });
  await expect(db.exec(ler('migrations', '0028_itens_abertos_e_base.sql'))).rejects.toThrow(/ja_aplicada/);
  await db.exec('rollback');
});

it('o jogador acrescenta item mágico oficial com a base; criação da campanha e aparência alheia continuam recusadas', async () => {
  expect(await rpc(player, 'codex_open_items_capability')).toBe(true);
  expect(await adicionar(player, darius, 'weapon-1', { baseItemId: 'longsword' })).toBeUndefined();
  expect(await adicionar(player, darius, 'potion-of-healing-common')).toBeUndefined();
  for (const proibido of ['custom-x', 'unid-0123456789', 'item-inventado']) expect(await adicionar(player, darius, proibido)).toMatch(/item_nao_autorizado/);
  expect((await inv(darius)).find(i => i.itemId === 'weapon-1')?.baseItemId).toBe('longsword');
});

it('entrega sem identificar leva aparência, imagem e base; o próprio jogador identifica e a base continua', async () => {
  await rpc(master, 'codex_grant_item', cid, darius, 'weapon-2', 1, JSON.stringify(mascara), op());
  const oculto = (await inv(darius)).find(i => i.itemId.startsWith('unid-'))!;
  expect(oculto.baseItemId).toBe('longsword');
  const vista = (await defs(player)).find(d => d.definitionId === oculto.itemId)!;
  expect(vista.data.definition).toMatchObject({ nome: 'Espada longa', raridade: 'mundano', imagem: IMAGEM });
  expect(JSON.stringify(vista)).not.toContain('weapon-2');
  await expect(rpc(master, 'codex_grant_item', cid, darius, 'weapon-2', 1, JSON.stringify({ ...mascara, base: { ...mascara.base, imagem: 'itens/weapon-2.png' } }), op())).rejects.toThrow(/operacao_invalida/);
  await expect(rpc(player, 'codex_attune', darius, oculto.id, true, op())).rejects.toThrow(/item_nao_identificado/);
  await rpc(player, 'codex_identify_instance', darius, oculto.id, op());
  expect((await inv(darius)).find(i => i.id === oculto.id)).toMatchObject({ itemId: 'weapon-2', baseItemId: 'longsword' });
});

it('entrega identificada de item genérico grava a base sem criar aparência, e a transferência a preserva', async () => {
  await rpc(master, 'codex_grant_item', cid, darius, 'ammunition-1', 25, JSON.stringify({ nome: 'Munição, +1', identificado: true, baseItemId: 'arrow' }), op());
  const flechas = (await inv(darius)).find(i => i.itemId === 'ammunition-1')!;
  expect(flechas).toMatchObject({ quantity: 25, baseItemId: 'arrow' });
  await rpc(player, 'transferir_item', darius, lydia, flechas.id, 5, op());
  expect((await inv(lydia)).find(i => i.itemId === 'ammunition-1')).toMatchObject({ quantity: 5, baseItemId: 'arrow' });
  await expect(rpc(player, 'codex_grant_item', cid, darius, 'ammunition-1', 1, null, op())).rejects.toThrow(/sem_permissao/);
});

it('o loot distribui uma vez só, com a base escolhida, identificado ou não', async () => {
  const linhas = [
    { id: 'l1', lootId: 'a', origem: { tipo: 'recompensa' }, itemId: 'weapon-1', nome: 'Arma, +1', quantidade: 2, coletada: 0, distribuida: 0 },
    { id: 'l2', lootId: 'b', origem: { tipo: 'recompensa' }, itemId: 'armor-1', nome: 'Armadura, +1', quantidade: 1, coletada: 0, distribuida: 0 },
  ];
  await db.query('delete from public.campaign_encounters where campaign_id=$1', [cid]);
  await db.query('insert into public.campaign_encounters(campaign_id,state,version) values($1,$2::jsonb,1)', [cid, JSON.stringify({ encontros: [{ id: 'e1', nome: 'Emboscada', participantes: [], atual: { criaturas: [], loot: linhas } }] })]);
  const versaoDoEncontro = async () => Number((await db.query<{ version: string }>('select version from public.campaign_encounters where campaign_id=$1', [cid])).rows[0].version);
  const antesLydia = (await inv(lydia)).length, primeira = op();
  await rpc(master, 'codex_loot_deliver', cid, 'e1', 'l1', lydia, 1, JSON.stringify(mascara), primeira, await versaoDoEncontro());
  await rpc(master, 'codex_loot_deliver', cid, 'e1', 'l1', lydia, 1, JSON.stringify(mascara), primeira, await versaoDoEncontro());
  await rpc(master, 'codex_loot_deliver', cid, 'e1', 'l2', lydia, 1, JSON.stringify({ nome: 'Armadura, +1', identificado: true, baseItemId: 'plate-armor' }), op(), await versaoDoEncontro());
  const novos = (await inv(lydia)).slice(antesLydia);
  expect(novos).toHaveLength(2);
  expect(novos[0].itemId).toMatch(/^unid-/);
  expect(novos[0].baseItemId).toBe('longsword');
  expect(novos[1]).toMatchObject({ itemId: 'armor-1', baseItemId: 'plate-armor' });
  await expect(rpc(master, 'codex_loot_deliver', cid, 'e1', 'l2', darius, 1, null, op(), await versaoDoEncontro())).rejects.toThrow(/loot_ja_distribuido/);
});

it('a reversão volta à lista de mundanos sem apagar o que já está nos inventários', async () => {
  const guardado = JSON.stringify(await inv(darius));
  await db.exec(ler('rollback', '0028_itens_abertos_e_base_down.sql'));
  expect(JSON.stringify(await inv(darius))).toBe(guardado);
  expect(await adicionar(player, darius, 'ring-of-invisibility')).toMatch(/item_nao_autorizado/);
  const [funcoes] = await diagnostico();
  expect(funcoes.map(f => f.situacao)).toEqual(Array(4).fill('antes'));
});
