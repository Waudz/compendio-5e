// Migração 0071 (PROPOSTA) em PostgreSQL em memória (PGlite). Dados FICTÍCIOS; não é o Supabase hospedado.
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

async function criar(uid: string, name: string, currency: Record<string, number>, inventory: unknown[]) {
  const draft = { id: "p", name, level: 3, publicLabels: { race: "Elfa", characterClass: "Ladina" }, inventory, currentHp: 20, temporaryHp: 0, currency };
  const r = await as(uid, "select * from public.create_guided_character($1, 'x', $2::jsonb, false, $3::jsonb)", [C, JSON.stringify(meta), JSON.stringify(draft)]);
  if (r.error) throw new Error(r.error);
  return r.rows[0].character_id as string;
}
type Item = { id: string; itemId: string; quantity: number; equipped?: boolean; customName?: string; imageId?: string; sintonia?: boolean; raridade?: string; efeitos?: string };
const titular = async (id: string) => (await rpc(U.mestre, "codex_holder", C, id)).rows[0].r as { items: Item[]; coins: Record<string, number> };

const lote = (uid: string | null, itens: unknown[], moedas: unknown[], op: string = randomUUID()) =>
  as(uid, "select public.codex_grant_batch($1, $2::jsonb, $3::jsonb, $4::uuid) as r", [C, JSON.stringify(itens), JSON.stringify(moedas), op]);
let ana: string, caio: string;

beforeAll(async () => {
  db = new PGlite(); await db.exec(stub);
  for (const f of readdirSync(dir).filter(f => f.endsWith(".sql")).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  for (const [n, id] of Object.entries(U)) await db.query("insert into auth.users (id, email) values ($1, $2)", [id, `${n}@exemplo.com`]);
  C = (await rpc(U.mestre, "create_campaign", "Mesa", "")).rows[0].r as string;
  const codigo = (await rpc(U.mestre, "create_invite", C, 10, 7)).rows[0].r as string;
  for (const u of [U.ana, U.caio]) await rpc(u, "join_campaign", codigo);
  ana = await criar(U.ana, "Elythelis", { gp: 25, sp: 7 }, []);
  caio = await criar(U.caio, "Brom", {}, []);
}, 120_000);

describe("distribuição pelo catálogo (0071)", () => {
  it("entrega itens e moedas a vários personagens numa só operação, e repetir não duplica", async () => {
    const op = randomUUID();
    const itens = [
      { character: ana, definition: "potion-of-healing", quantity: 3, mask: null },
      { character: caio, definition: "potion-of-healing", quantity: 2, mask: null },
      { character: caio, definition: "dagger", quantity: 1, mask: null },
    ];
    const moedas = [{ character: ana, coins: { gp: 50 } }, { character: caio, coins: { gp: 50, sp: 3 } }];
    expect((await lote(U.mestre, itens, moedas, op)).error).toBeUndefined();
    expect((await lote(U.mestre, itens, moedas, op)).error).toBeUndefined();   // resposta perdida
    const a = await titular(ana), c = await titular(caio);
    expect(a.items.map(i => [i.itemId, i.quantity])).toEqual([["potion-of-healing", 3]]);
    expect(c.items.map(i => [i.itemId, i.quantity]).sort()).toEqual([["dagger", 1], ["potion-of-healing", 2]]);
    expect(a.coins).toMatchObject({ gp: 75, sp: 7 });
    expect(c.coins).toMatchObject({ gp: 50, sp: 3 });
  });

  it("item mágico não identificado chega com a aparência, um exemplar por unidade", async () => {
    const mask = { nome: "Frasco turvo", descricao: "Um líquido espesso." };
    expect((await lote(U.mestre, [{ character: caio, definition: "potion-of-giant-strength-hill", quantity: 2, mask }], [])).error).toBeUndefined();
    const c = await titular(caio), ocultos = c.items.filter(i => i.itemId.startsWith("unid-"));
    expect(ocultos).toHaveLength(2);
    expect(ocultos.every(i => i.quantity === 1)).toBe(true);
  });

  it("qualquer recusa desfaz tudo", async () => {
    const antes = await titular(ana);
    const r = await lote(U.mestre, [{ character: ana, definition: "dagger", quantity: 1, mask: null }], [{ character: randomUUID(), coins: { gp: 10 } }]);
    expect(r.error).toMatch(/destino_invalido/);
    expect(await titular(ana)).toEqual(antes);
  });

  it("só o mestre distribui", async () => {
    const r = await lote(U.ana, [{ character: ana, definition: "dagger", quantity: 1, mask: null }], [{ character: ana, coins: { pp: 10 } }]);
    expect(r.error).toBeDefined();
    expect((await lote(null, [], [{ character: ana, coins: { pp: 10 } }])).error).toBeDefined();
    expect((await titular(ana)).coins.pp ?? 0).toBe(0);
  });

  it("recusa pedido vazio, quantidade inválida e destinatário de moedas repetido", async () => {
    expect((await lote(U.mestre, [], [])).error).toMatch(/operacao_invalida/);
    expect((await lote(U.mestre, [{ character: ana, definition: "dagger", quantity: 0, mask: null }], [])).error).toMatch(/operacao_invalida/);
    expect((await lote(U.mestre, [], [{ character: ana, coins: { gp: 1 } }, { character: ana, coins: { gp: 1 } }])).error).toMatch(/operacao_invalida/);
  });

  it("o rollback remove as funções", async () => {
    await db.exec(readFileSync(join(__dirname, "rollback", "0071_distribuicao_pelo_catalogo_down.sql"), "utf8"));
    expect((await rpc(U.mestre, "codex_grant_batch_capability")).error).toBeDefined();
  });
});
