// Migração 0091 em PostgreSQL em memória (PGlite). Dados FICTÍCIOS; não é o Supabase hospedado.
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { storageStub } from "./stub-storage";

const dir = join(__dirname, "migrations");
const U = { mestre: "00000000-0000-0000-0000-00000000000a", ana: "00000000-0000-0000-0000-00000000000b" };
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
let db: PGlite, C: string;
async function as(uid: string | null, q: string, params: unknown[] = []): Promise<R> {
  await db.exec(`set role ${uid ? "authenticated" : "anon"}; select set_config('request.jwt.claim.sub', '${uid ?? ""}', false);`);
  try { return { rows: (await db.query<Record<string, unknown>>(q, params)).rows }; }
  catch (e) { return { rows: [], error: (e as Error).message }; }
  finally { await db.exec("reset role"); }
}
const rpc = (uid: string, fn: string, ...a: unknown[]) => as(uid, `select public.${fn}(${a.map((_, i) => `$${i + 1}`).join(",")}) as r`, a);
const real = { mode: "real" };
const meta = { identidadePublica: { settings: { imageUrl: null, title: "", name: real, surname: real, race: real, characterClass: real, level: real, description: "" }, card: { imageUrl: null, title: "", name: "x", surname: null, race: "x", characterClass: "x", level: "1", description: "" } } };
type Item = { id: string; itemId: string; quantity: number; equipped?: boolean; origin?: string; customName?: string };
const mk = (itemId: string, quantity: number, extra: Partial<Item> = {}): Item => ({ id: randomUUID(), itemId, quantity, equipped: false, origin: "acquired", ...extra });

async function criar(inventory: Item[]) {
  const draft = { id: "p", name: "Elythelis", level: 3, publicLabels: { race: "Elfa", characterClass: "Ladina" }, inventory, currentHp: 20, temporaryHp: 0, currency: {} };
  const r = await as(U.ana, "select * from public.create_guided_character($1, 'x', $2::jsonb, false, $3::jsonb)", [C, JSON.stringify(meta), JSON.stringify(draft)]);
  if (r.error) throw new Error(r.error);
  return r.rows[0].character_id as string;
}
const inventario = async (id: string) => (await db.query<{ draft: { inventory: Item[] } }>("select draft from public.character_sheets where character_id = $1", [id])).rows[0].draft.inventory;
const movimentos = async (id: string) => (await db.query<{ texto: string; delta: number }>("select texto, delta from public.codex_movimentacoes where alvo_id = $1 order by id", [id])).rows;

beforeAll(async () => {
  db = new PGlite(); await db.exec(stub);
  for (const f of readdirSync(dir).filter(f => f.endsWith(".sql")).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  for (const [n, id] of Object.entries(U)) await db.query("insert into auth.users (id, email) values ($1, $2)", [id, `${n}@exemplo.com`]);
  C = (await rpc(U.mestre, "create_campaign", "Mesa", "")).rows[0].r as string;
  const codigo = (await rpc(U.mestre, "create_invite", C, 10, 7)).rows[0].r as string;
  await rpc(U.ana, "join_campaign", codigo);
}, 120_000);

describe("unir itens repetidos (0091)", () => {
  it("o mestre une linhas idênticas, mantém a ordem e a primeira linha; é idempotente", async () => {
    const a = mk("dagger", 1), b = mk("shortbow", 1), c = mk("dagger", 2), d = mk("dagger", 1, { customName: "Presa curva" }), e = mk("dagger", 1, { equipped: true });
    const ficha = await criar([a, b, c, d, e]);
    const r = await rpc(U.mestre, "unir_itens_repetidos", ficha);
    expect(r.error).toBeUndefined();
    expect(r.rows[0].r).toBe(1);
    const inv = await inventario(ficha);
    expect(inv.map(i => [i.id, i.itemId, i.quantity])).toEqual([[a.id, "dagger", 3], [b.id, "shortbow", 1], [d.id, "dagger", 1], [e.id, "dagger", 1]]);
    const mov = await movimentos(ficha);
    expect(mov.reduce((t, m) => t + m.delta, 0)).toBe(0);
    expect(mov.every(m => m.texto === "União de linhas repetidas do inventário")).toBe(true);
    expect((await rpc(U.mestre, "unir_itens_repetidos", ficha)).rows[0].r).toBe(0);
  });
  it("não une quando a soma passa de 1.000.000 nem para quem não é mestre", async () => {
    const ficha = await criar([mk("dagger", 999999), mk("dagger", 5)]);
    expect((await rpc(U.mestre, "unir_itens_repetidos", ficha)).rows[0].r).toBe(0);
    expect((await inventario(ficha)).map(i => i.quantity)).toEqual([999999, 5]);
    expect((await rpc(U.ana, "unir_itens_repetidos", ficha)).error).toMatch(/ficha_nao_encontrada/);
  });
});
