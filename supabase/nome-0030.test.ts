// Banco local descartável (PGlite): 0030 (nome ou alcunha no título público).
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
let db: PGlite, cid: string, outraCampanha: string, darius: string, lydia: string, carta: string;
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
beforeAll(async () => {
  db = new PGlite(); await db.exec(stub);
  const arquivos = readdirSync(join(__dirname, 'migrations')).filter(x => x.endsWith('.sql')).sort();
  for (const f of arquivos.filter(f => f < '0030')) await db.exec(readFileSync(join(__dirname, 'migrations', f), 'utf8'));
  await db.query('insert into auth.users(id,email) values($1,$2),($3,$4),($5,$6)', [master, 'm@example.invalid', player, 'p@example.invalid', outro, 'o@example.invalid']);
  cid = await rpc(master, 'create_campaign', 'Teste', '') as string;
  for (const u of [player, outro]) await rpc(u, 'join_campaign', await rpc(master, 'create_invite', cid, 10, 7));
  outraCampanha = await rpc(outro, 'create_campaign', 'Outra', '') as string;
  const real = { mode: 'real' };
  const meta = JSON.stringify({ identidadePublica: { settings: { imageUrl: null, title: '', name: real, surname: real, race: real, characterClass: real, level: real, description: '' }, card: { imageUrl: null, title: '', name: 'x', surname: null, race: 'x', characterClass: 'x', level: '1', description: '' } } });
  const criar = async (u: string, nome: string, inventory: unknown[] = []) => (await como<{ character_id: string }>(u, "select * from public.create_guided_character($1,'x',$2::jsonb,false,$3::jsonb)", [cid, meta, JSON.stringify({ id: 'p', name: nome, level: 3, publicLabels: {}, inventory, currentHp: 20, temporaryHp: 0 })]))[0].character_id;
  darius = await criar(player, 'Darius'); lydia = await criar(outro, 'Lydia');
}, 120000);
afterAll(async () => { await db?.close(); });

const titulo = async (id: string) => (await db.query<{ title: string; visibility: string }>("select title, visibility from public.notes where id=$1", [id])).rows[0];
const ficha = (who: string, id: string, patch: object) => como(who, "update public.character_sheets set draft=draft||$1::jsonb where character_id=$2", [JSON.stringify(patch), id]);

it("a alcunha não troca o nome; a preferência vale, e a correção não publica linhas", async () => {
  await ficha(player, darius, { nickname: "o matador" });
  expect((await titulo(darius)).title).toBe("o matador");   // comportamento antigo, o defeito relatado
  const antes = (await titulo(darius)).visibility;
  await db.exec(ler("migrations", "0030_nome_ou_alcunha.sql"));
  expect(await titulo(darius)).toEqual({ title: "Darius", visibility: antes });
  await ficha(player, darius, { nameDisplay: "alias" });
  expect((await titulo(darius)).title).toBe("o matador");
  await ficha(player, darius, { nameDisplay: "both" });
  expect((await titulo(darius)).title).toBe("Darius, o matador");
  await ficha(player, darius, { nameDisplay: "name" });
  expect((await titulo(darius)).title).toBe("Darius");

  const npc = await rpc(master, "codex_save", cid, null, 0, { category: "npc", systemId: "dnd5e-2014", title: "Goblin", description: [], secret: "", fields: { nickname: "o matador", nameDisplay: "both" } }) as string;
  const publico = async () => (await db.query<{ t: string }>("select public.codex_public_title($1) as t", [npc])).rows[0].t;
  await db.query("update public.campaign_codex set revealed=array['name'] where id=$1", [npc]);
  expect(await publico()).toBe("Goblin");   // alcunha não revelada nunca aparece
  await db.query("update public.campaign_codex set revealed=array['name','nickname'] where id=$1", [npc]);
  expect(await publico()).toBe("Goblin, o matador");

  await expect(db.exec(ler("migrations", "0030_nome_ou_alcunha.sql"))).rejects.toThrow(/ja_aplicada/);
  await db.exec("rollback");
  await db.exec(ler("rollback", "0030_nome_ou_alcunha_down.sql"));
  expect((await titulo(darius)).title).toBe("o matador");
});
