// Banco local descartável (PGlite): o que o jogador recebe de um mapa e de um documento, liberado ou não, com todas as migrações.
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
const master = '00000000-0000-4000-8000-000000000001', player = '00000000-0000-4000-8000-000000000002';
let db: PGlite, cid: string, mapa: string, carta: string;
async function rpc(who: string, fn: string, ...args: unknown[]) {
  await db.exec('set role authenticated');
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [who]);
  try { return (await db.query<{ r: unknown }>(`select public.${fn}(${args.map((_, i) => '$' + (i + 1)).join(',')}) as r`, args)).rows[0].r; } finally { await db.exec('reset role'); }
}
const texto = (t: string) => [{ type: 'paragraph', content: [{ type: 'text', text: t, styles: {} }] }];
const dados = (title: string, tipo: string, descricao: string, fields: Record<string, string> = {}) => ({ category: 'discovery', systemId: 'dnd5e-2014', title, description: texto(descricao), fields: { type: tipo, ...fields }, sheet: [], secret: 'SEGREDO-DO-MESTRE' });
type Ent = { id: string; title: string; fields?: Record<string, string>; description?: unknown; secret?: string };
const doJogador = async () => await rpc(player, 'codex_list', cid) as Ent[];

beforeAll(async () => {
  db = new PGlite(); await db.exec(stub);
  for (const f of readdirSync(join(__dirname, 'migrations')).filter(x => x.endsWith('.sql')).sort()) await db.exec(readFileSync(join(__dirname, 'migrations', f), 'utf8'));
  await db.query('insert into auth.users(id,email) values($1,$2),($3,$4)', [master, 'm@example.invalid', player, 'p@example.invalid']);
  cid = await rpc(master, 'create_campaign', 'Teste', '') as string;
  await rpc(player, 'join_campaign', await rpc(master, 'create_invite', cid, 10, 7));
  mapa = await rpc(master, 'codex_save', cid, null, 0, JSON.stringify(dados('Mapa da Cripta', 'Mapa', 'DESCRICAO-DO-MAPA', { context: 'CONTEXTO-DO-MAPA' }))) as string;
  carta = await rpc(master, 'codex_save', cid, null, 0, JSON.stringify(dados('Carta velha', 'Carta', 'TEXTO-DA-CARTA'))) as string;
}, 180000);
afterAll(async () => { await db?.close(); });

it('mapa e documento não liberados não chegam ao jogador', async () => {
  const tudo = JSON.stringify(await doJogador());
  for (const x of ['Mapa da Cripta', 'DESCRICAO-DO-MAPA', 'CONTEXTO-DO-MAPA', 'Carta velha', 'TEXTO-DA-CARTA', 'SEGREDO-DO-MESTRE']) expect(tudo).not.toContain(x);
});

it('liberado, o mapa entrega a descrição e o contexto, nunca as notas do mestre; o outro documento continua oculto', async () => {
  await rpc(master, 'codex_document_release', cid, mapa, true);
  const lista = await doJogador(), tudo = JSON.stringify(lista);
  expect(lista.map(e => e.title)).toEqual(['Mapa da Cripta']);
  expect(tudo).toContain('DESCRICAO-DO-MAPA');
  expect(tudo).toContain('CONTEXTO-DO-MAPA');
  for (const x of ['SEGREDO-DO-MESTRE', 'TEXTO-DA-CARTA', 'Carta velha']) expect(tudo).not.toContain(x);
});

it('recolher o mapa tira tudo de novo', async () => {
  await rpc(master, 'codex_document_release', cid, mapa, false);
  expect(JSON.stringify(await doJogador())).not.toContain('DESCRICAO-DO-MAPA');
});
