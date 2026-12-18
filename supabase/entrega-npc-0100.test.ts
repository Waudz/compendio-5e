// Migração 0100 em PostgreSQL em memória (PGlite). Dados FICTÍCIOS; não é o Supabase hospedado.
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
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
let db: PGlite, C: string, sett: string, ana: string;
async function as(uid: string, q: string, params: unknown[] = []): Promise<R> {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false);`);
  try { return { rows: (await db.query<Record<string, unknown>>(q, params)).rows }; }
  catch (e) { return { rows: [], error: (e as Error).message }; }
  finally { await db.exec("reset role"); }
}
const rpc = (uid: string, fn: string, ...a: unknown[]) => as(uid, `select public.${fn}(${a.map((_, i) => `$${i + 1}`).join(",")}) as r`, a);
const real = { mode: "real" };
const meta = { identidadePublica: { settings: { imageUrl: null, title: "", name: real, surname: real, race: real, characterClass: real, level: real, description: "" }, card: { imageUrl: null, title: "", name: "x", surname: null, race: "x", characterClass: "x", level: "1", description: "" } } };
const lote = (uid: string, itens: unknown[], moedas: unknown[], op: string = randomUUID()) =>
  as(uid, "select public.codex_grant_batch_npc($1, $2::jsonb, $3::jsonb, $4::uuid) as r", [C, JSON.stringify(itens), JSON.stringify(moedas), op]);
const inventario = async (id: string) => (await db.query<{ items: { itemId: string; quantity: number }[]; coins: Record<string, number> }>("select items, coins from public.codex_npc_inventory where note_id=$1", [id])).rows[0];

beforeAll(async () => {
  db = new PGlite(); await db.exec(stub);
  for (const f of readdirSync(dir).filter(f => f.endsWith(".sql")).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  for (const [n, id] of Object.entries(U)) await db.query("insert into auth.users(id,email)values($1,$2)", [id, n + "@example.test"]);
  C = (await rpc(U.mestre, "create_campaign", "Mesa de teste", "")).rows[0].r as string;
  await rpc(U.ana, "join_campaign", (await rpc(U.mestre, "create_invite", C, 10, 7)).rows[0].r);
  const salvo = await rpc(U.mestre, "codex_save", C, null, 0, JSON.stringify({ category: "npc", systemId: "dnd5e-2014", title: "Sett", fields: { companion: "sim" }, sheet: [] }));
  if (salvo.error) throw Error(salvo.error);
  sett = salvo.rows[0].r as string;
  const draft = { id: "p", name: "Elythelis", level: 3, publicLabels: { race: "Elfa", characterClass: "Ladina" }, inventory: [], currentHp: 20, temporaryHp: 0, currency: {} };
  const c = await as(U.ana, "select * from public.create_guided_character($1, 'x', $2::jsonb, false, $3::jsonb)", [C, JSON.stringify(meta), JSON.stringify(draft)]);
  if (c.error) throw Error(c.error);
  ana = c.rows[0].character_id as string;
}, 120000);
afterAll(async () => { await db?.close(); });

describe("entrega a NPC sem ficha (0100)", () => {
  it("entrega itens e moedas ao inventário do NPC, e item igual soma na mesma linha", async () => {
    expect((await lote(U.mestre, [{ npc: sett, definition: "dagger", quantity: 2 }], [{ npc: sett, coins: { gp: 5 } }])).error).toBeUndefined();
    expect((await lote(U.mestre, [{ npc: sett, definition: "dagger", quantity: 3 }, { npc: sett, definition: "rope-hempen-50-feet", quantity: 1 }], [{ npc: sett, coins: { gp: 2, sp: 1 } }])).error).toBeUndefined();
    const inv = await inventario(sett);
    expect(inv.items.map(i => [i.itemId, i.quantity])).toEqual([["dagger", 5], ["rope-hempen-50-feet", 1]]);
    expect(inv.coins).toEqual({ gp: 7, sp: 1 });
  });
  it("repetir a mesma operação não entrega de novo", async () => {
    const op = randomUUID(), pedido = [{ npc: sett, definition: "torch", quantity: 4 }];
    await lote(U.mestre, pedido, [], op); await lote(U.mestre, pedido, [], op);
    expect((await inventario(sett)).items.find(i => i.itemId === "torch")?.quantity).toBe(4);
  });
  it("mistura ficha e NPC na mesma operação", async () => {
    const r = await lote(U.mestre, [{ npc: sett, definition: "torch", quantity: 1 }, { character: ana, definition: "dagger", quantity: 1 }], []);
    expect(r.error).toBeUndefined();
    expect((await inventario(sett)).items.find(i => i.itemId === "torch")?.quantity).toBe(5);
    const ficha = (await db.query<{ draft: { inventory: { itemId: string }[] } }>("select draft from public.character_sheets where character_id=$1", [ana])).rows[0];
    expect(ficha.draft.inventory.map(i => i.itemId)).toContain("dagger");
  });
  it("falha em uma linha não entrega nada", async () => {
    const antes = JSON.stringify(await inventario(sett));
    const r = await lote(U.mestre, [{ npc: sett, definition: "dagger", quantity: 1 }, { character: randomUUID(), definition: "dagger", quantity: 1 }], []);
    expect(r.error).toBeTruthy();
    expect(JSON.stringify(await inventario(sett))).toBe(antes);
  });
  it("recusa jogador, NPC inexistente, linha ambígua e quantidade zero", async () => {
    expect((await lote(U.ana, [{ npc: sett, definition: "dagger", quantity: 1 }], [])).error).toMatch(/sem_permissao/);
    expect((await lote(U.mestre, [{ npc: randomUUID(), definition: "dagger", quantity: 1 }], [])).error).toMatch(/npc_indisponivel/);
    expect((await lote(U.mestre, [{ npc: sett, character: ana, definition: "dagger", quantity: 1 }], [])).error).toMatch(/operacao_invalida/);
    expect((await lote(U.mestre, [{ npc: sett, definition: "dagger", quantity: 0 }], [])).error).toMatch(/operacao_invalida/);
  });
});
