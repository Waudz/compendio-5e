// Migração 0062 (PROPOSTA) em PostgreSQL em memória (PGlite). Dados FICTÍCIOS; não é o Supabase hospedado.
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { storageStub } from "./stub-storage";

const dir = join(__dirname, "migrations");
const U = { mestre: "00000000-0000-0000-0000-00000000000a", ana: "00000000-0000-0000-0000-00000000000b", caio: "00000000-0000-0000-0000-00000000000c", fora: "00000000-0000-0000-0000-00000000000d" };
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
type R = { rows: Record<string, unknown>[]; error?: string };
let db: PGlite, C: string, elythelis: string, bau: string, aldric: string;
async function as(uid: string | null, q: string, params: unknown[] = []): Promise<R> {
  await db.exec(`set role ${uid ? "authenticated" : "anon"}; select set_config('request.jwt.claim.sub', '${uid ?? ""}', false);`);
  try { return { rows: (await db.query<Record<string, unknown>>(q, params)).rows }; }
  catch (e) { return { rows: [], error: (e as Error).message }; }
  finally { await db.exec("reset role"); }
}
const rpc = (uid: string, fn: string, ...a: unknown[]) => as(uid, `select public.${fn}(${a.map((_, i) => `$${i + 1}`).join(",")}) as r`, a);
const real = { mode: "real" };
const meta = { identidadePublica: { settings: { imageUrl: null, title: "", name: real, surname: real, race: real, characterClass: real, level: real, description: "" }, card: { imageUrl: null, title: "", name: "x", surname: null, race: "x", characterClass: "x", level: "1", description: "" } } };

const rico = [
  { id: "i-espada", itemId: "longsword", quantity: 1, equipped: true, origin: "starting", customName: "Lâmina de Elythelis", sintonia: true, raridade: "rare", efeitos: "Brilha ao luar", imageId: "11111111-1111-4111-8111-111111111111" },
  { id: "i-pocao", itemId: "potion-of-healing", quantity: 5, equipped: false, origin: "acquired" },
  { id: "i-adaga", itemId: "dagger", quantity: 3, equipped: true, origin: "starting" },
];
async function criar(uid: string, name: string, currency: Record<string, number>, inventory: unknown[]) {
  const draft = { id: "p", name, level: 3, publicLabels: { race: "Elfa", characterClass: "Ladina" }, inventory, currentHp: 20, temporaryHp: 0, currency };
  const r = await as(uid, "select * from public.create_guided_character($1, 'x', $2::jsonb, false, $3::jsonb)", [C, JSON.stringify(meta), JSON.stringify(draft)]);
  if (r.error) throw new Error(r.error);
  return r.rows[0].character_id as string;
}
type Item = { id: string; itemId: string; quantity: number; equipped?: boolean; customName?: string; imageId?: string; sintonia?: boolean; raridade?: string; efeitos?: string };
const titular = async (id: string) => (await rpc(U.mestre, "codex_holder", C, id)).rows[0].r as { items: Item[]; coins: Record<string, number> };
const tudo = (uid: string | null, de: string, para: string, linhas: unknown[], moedas: unknown, op: string = randomUUID()) =>
  as(uid, "select public.codex_transfer_all($1, $2, $3, $4::jsonb, $5::jsonb, $6::uuid) as r", [C, de, para, JSON.stringify(linhas), moedas === null ? null : JSON.stringify(moedas), op]);

beforeAll(async () => {
  db = new PGlite(); await db.exec(stub);
  for (const f of readdirSync(dir).filter(f => f.endsWith(".sql")).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  for (const [n, id] of Object.entries(U)) await db.query("insert into auth.users (id, email) values ($1, $2)", [id, `${n}@exemplo.com`]);
  C = (await rpc(U.mestre, "create_campaign", "Mesa", "")).rows[0].r as string;
  const codigo = (await rpc(U.mestre, "create_invite", C, 10, 7)).rows[0].r as string;
  for (const u of [U.ana, U.caio]) await rpc(u, "join_campaign", codigo);
  elythelis = await criar(U.ana, "Elythelis", { gp: 25, sp: 7 }, []);
  // pertences entregues pelo mestre (pela função de entrega: a ficha só aceita itens que entram por ela); a dona equipa depois
  for (const [def, q] of [["longsword", 1], ["potion-of-healing", 5], ["dagger", 3]] as const) {
    const g = await rpc(U.mestre, "codex_grant_item", C, elythelis, def, q, null, randomUUID()); if (g.error) throw new Error(g.error);
  }
  const lida = (await db.query<{ draft: { inventory: Record<string, unknown>[] }; revision: number }>("select draft, revision from public.character_sheets where character_id = $1", [elythelis])).rows[0];
  const equipado = lida.draft.inventory.map(i => ({ ...i, equipped: i.itemId !== "potion-of-healing" }));
  const salvo = await as(U.ana, "select * from public.save_guided_character($1, $2, $3::jsonb)", [elythelis, lida.revision, JSON.stringify({ ...lida.draft, inventory: equipado })]);
  if (salvo.error) throw new Error(salvo.error);
  const prisao = (await rpc(U.mestre, "codex_save", C, null, 0, JSON.stringify({ category: "location", systemId: "dnd5e-2014", title: "Prisão de Daggerford", description: [], fields: { type: "Masmorra" }, sheet: [] }))).rows[0].r as string;
  bau = (await rpc(U.mestre, "codex_storage_save", C, null, null, "Baú da Prisão", "deposito", prisao)).rows[0].r as string;
  aldric = (await rpc(U.mestre, "codex_save", C, null, 0, JSON.stringify({ category: "npc", systemId: "dnd5e-2014", title: "Aldric", description: [], fields: {}, sheet: [] }))).rows[0].r as string;
}, 120_000);

const PNG = "data:image/png;base64,iVBORw0KGgo=";
const imagemDe = async () => (await db.query<{ image: string | null; version: number }>("select image, version from public.codex_storages where id = $1", [bau])).rows[0];

describe("imagem própria do recipiente (0062)", () => {
  it("o mestre define, troca e remove a imagem sem mexer na versão do conteúdo; o NPC vinculado não interfere", async () => {
    const antes = await imagemDe();
    expect(antes.image).toBeNull();
    expect((await as(U.mestre, "select public.codex_storage_image($1, $2, $3)", [C, bau, PNG])).error).toBeUndefined();
    expect(await imagemDe()).toEqual({ image: PNG, version: antes.version });
    expect((await rpc(U.mestre, "codex_storage_save", C, bau, aldric, "Baú da Prisão", "deposito", null)).error).toBeUndefined();   // vincular outro NPC
    expect((await imagemDe()).image).toBe(PNG);
    expect((await as(U.mestre, "select public.codex_storage_image($1, $2, null)", [C, bau])).error).toBeUndefined();
    expect((await imagemDe()).image).toBeNull();
  });
  it("jogador e anônimo não alteram; formato inválido e recipiente inexistente são recusados", async () => {
    expect((await as(U.ana, "select public.codex_storage_image($1, $2, $3)", [C, bau, PNG])).error).toBeDefined();
    expect((await as(null, "select public.codex_storage_image($1, $2, $3)", [C, bau, PNG])).error).toBeDefined();
    expect((await as(U.mestre, "select public.codex_storage_image($1, $2, 'http://x/y.png')", [C, bau])).error).toBeDefined();
    expect((await as(U.mestre, "select public.codex_storage_image($1, $2, $3)", [C, randomUUID(), PNG])).error).toContain("armazenamento_inexistente");
    expect((await imagemDe()).image).toBeNull();
  });
});
