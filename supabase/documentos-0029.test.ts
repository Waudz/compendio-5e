// Banco local descartável (PGlite): 0029 (documentos: liberação binária, leitura por quem está com o exemplar e aquisição sem duplicar).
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
  for (const f of arquivos.filter(f => f < '0029')) await db.exec(readFileSync(join(__dirname, 'migrations', f), 'utf8'));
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

type Doc = { entryId: string; title: string; type: string; released: boolean; holders: string[]; owner?: string; content?: unknown; people?: Record<string, string> };
const docs = async (who: string) => await rpc(who, 'codex_documents', cid) as Doc[];
const diagnostico = async () => (await db.exec(ler('preflight', '0029_conferir.sql'))).map(r => r.rows as Record<string, unknown>[]);
const erro = async (p: Promise<unknown>) => { try { await p; return ''; } catch (e) { return (e as Error).message; } };

it('o diagnóstico confere, a aplicação é aditiva e não se repete', async () => {
  expect((await diagnostico())[0][0].situacao).toBe('antes');
  await db.exec(ler('migrations', '0029_documentos.sql'));
  const [funcoes, dados] = await diagnostico();
  expect(funcoes[0].situacao).toBe('depois');
  expect(dados[0]).toMatchObject({ ja_aplicada: true });
  await expect(db.exec(ler('migrations', '0029_documentos.sql'))).rejects.toThrow(/ja_aplicada/);
  await db.exec('rollback');
});

it('NPC não libera; entregar a um jogador libera para a campanha, sem as observações do mestre', async () => {
  const objeto = { definitionId: 'custom-desc-carta-' + op(), definition: { id: 'x', en: 'Carta', nome: 'Carta', categoria: 'equipamento', raridade: 'mundano' }, sheet: [] };
  objeto.definition.id = objeto.definitionId;
  carta = await rpc(master, 'codex_discovery_save', cid, null, 0, { category: 'discovery', systemId: 'dnd5e-2014', title: 'Carta da Rainha', description: [{ type: 'paragraph', content: [{ type: 'text', text: 'Encontre-me na ponte.', styles: {} }] }], secret: 'SEGREDO-DO-MESTRE', fields: { type: 'Carta', author: 'A rainha' } }, { object: objeto }) as string;
  const npc = await rpc(master, 'codex_save', cid, null, 0, { category: 'npc', systemId: 'dnd5e-2014', title: 'Mensageiro', description: [], secret: '', fields: {} }) as string;
  await rpc(master, 'codex_object_give', cid, carta, npc, null, op());
  expect(await docs(player)).toEqual([]);
  expect(await erro(rpc(player, 'codex_document_take', cid, carta, darius, op()))).toMatch(/documento_nao_liberado/);
  expect(await erro(rpc(player, 'codex_document_release', cid, carta, true))).toMatch(/sem_permissao/);
  await rpc(master, 'codex_object_give', cid, carta, darius, null, op());
  expect(await docs(player)).toMatchObject([{ title: 'Carta da Rainha', type: 'Carta', released: true, holders: [darius], people: { author: 'A rainha' } }]);
  expect(await docs(outro)).toMatchObject([{ released: true, holders: [] }]);
  expect(JSON.stringify(await docs(outro))).toContain('Encontre-me na ponte.');
  expect(JSON.stringify([await docs(player), await docs(outro), await docs(master)])).not.toContain('SEGREDO-DO-MESTRE');
  expect(await erro(rpc(outro, 'codex_documents', outraCampanha))).toBe('');
});

it('posse individual e única; descartar não revoga, revogar não tira de quem tem, e salvar de novo não libera', async () => {
  expect(await erro(rpc(outro, 'codex_document_take', cid, carta, lydia, op()))).toMatch(/documento_com_outro_dono/);
  expect(await erro(rpc(outro, 'codex_document_take', cid, carta, darius, op()))).toMatch(/ficha_nao_encontrada/);
  // revogação manual vale mesmo com o exemplar em um inventário, e um salvamento da ficha não a desfaz
  await rpc(master, 'codex_document_release', cid, carta, false);
  await gravarComo(player, darius, await inv(darius));
  expect(await docs(outro)).toEqual([]);
  expect(await docs(player)).toMatchObject([{ released: false, holders: [darius] }]);
  await rpc(master, 'codex_document_release', cid, carta, true);
  await gravarComo(player, darius, (await inv(darius)).filter(i => !i.objectId));
  expect((await docs(outro))[0].released).toBe(true);
  const operacao = op();
  await rpc(outro, 'codex_document_take', cid, carta, lydia, operacao);
  await rpc(outro, 'codex_document_take', cid, carta, lydia, operacao);
  await rpc(outro, 'codex_document_take', cid, carta, lydia, op());
  expect((await inv(lydia)).filter(i => i.objectId)).toHaveLength(1);
  expect((await docs(outro))[0].holders).toEqual([lydia]);
});

it('a reversão devolve a função anterior', async () => {
  await db.exec(ler('rollback', '0029_documentos_down.sql'));
  expect((await diagnostico())[0][0].situacao).toBe('antes');
});
