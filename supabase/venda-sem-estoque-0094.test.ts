// Migração 0094 em PostgreSQL em memória (PGlite): venda que zera o comércio mantém a linha com quantidade 0. Dados FICTÍCIOS.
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
let db: PGlite, C: string, destino: string;
async function as(uid: string, q: string, params: unknown[] = []): Promise<R> {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false);`);
  try { return { rows: (await db.query<Record<string, unknown>>(q, params)).rows }; }
  catch (e) { return { rows: [], error: (e as Error).message }; }
  finally { await db.exec("reset role"); }
}
const rpc = (uid: string, fn: string, ...a: unknown[]) => as(uid, `select public.${fn}(${a.map((_, i) => `$${i + 1}`).join(",")}) as r`, a);
const real = { mode: "real" };
const meta = { identidadePublica: { settings: { imageUrl: null, title: "", name: real, surname: real, race: real, characterClass: real, level: real, description: "" }, card: { imageUrl: null, title: "", name: "x", surname: null, race: "x", characterClass: "x", level: "1", description: "" } } };
const subir = () => readFileSync(join(dir, "0094_venda_mantem_linha_sem_estoque.sql"), "utf8");
const voltar = () => readFileSync(join(__dirname, "rollback", "0094_venda_mantem_linha_sem_estoque_down.sql"), "utf8");
async function comercio(qtd: number) {
  const itens = [{ id: "p1", itemId: "pao", quantity: qtd, equipped: false, origin: "acquired" }];
  const r = await as(U.mestre, "select public.codex_commercial_create($1,null,$2,null,$3::jsonb,$4::jsonb,$5::jsonb,$6::text[],null) as r", [C, "Padaria", JSON.stringify(itens), "{}", "[]", []]);
  if (r.error) throw Error(r.error);
  return r.rows[0].r as string;
}
const itensDe = async (id: string) => (await db.query<{ items: { id: string; quantity: number }[] }>("select items from public.codex_storages where id=$1", [id])).rows[0].items;

beforeAll(async () => {
  db = new PGlite(); await db.exec(stub);
  for (const f of readdirSync(dir).filter(f => f.endsWith(".sql") && f < "0094").sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  for (const [n, id] of Object.entries(U)) await db.query("insert into auth.users(id,email)values($1,$2)", [id, n + "@example.test"]);
  C = (await rpc(U.mestre, "create_campaign", "Mesa fictícia", "")).rows[0].r as string;
  const convite = (await rpc(U.mestre, "create_invite", C, 10, 7)).rows[0].r;
  await rpc(U.ana, "join_campaign", convite);
  const draft = { id: "p", name: "Ana", level: 1, publicLabels: { race: "Humano", characterClass: "Guerreiro" }, inventory: [], currency: {} };
  const r = await as(U.ana, "select * from public.create_guided_character($1,'x',$2::jsonb,false,$3::jsonb)", [C, JSON.stringify(meta), JSON.stringify(draft)]);
  if (r.error) throw Error(r.error);
  destino = r.rows[0].character_id as string;
}, 120_000);

describe("0094: venda mantém a linha sem estoque", () => {
  it("antes: vender tudo tira a linha", async () => {
    const origem = await comercio(2);
    const r = await rpc(U.mestre, "codex_trade", C, origem, destino, "p1", 2, null, randomUUID());
    expect(r.error).toBeUndefined();
    expect(await itensDe(origem)).toEqual([]);
  });
  it("depois: vender tudo deixa quantidade 0; vender parte só desconta; sem estoque não vende", async () => {
    await db.exec(subir()); await db.exec(subir());   // idempotente
    const origem = await comercio(3);
    expect((await rpc(U.mestre, "codex_trade", C, origem, destino, "p1", 1, null, randomUUID())).error).toBeUndefined();
    expect((await itensDe(origem))[0].quantity).toBe(2);
    expect((await rpc(U.mestre, "codex_trade", C, origem, destino, "p1", 2, null, randomUUID())).error).toBeUndefined();
    expect(await itensDe(origem)).toEqual([expect.objectContaining({ id: "p1", quantity: 0 })]);
    expect((await rpc(U.mestre, "codex_trade", C, origem, destino, "p1", 1, null, randomUUID())).error).toContain("quantidade_insuficiente");
  });
  it("rollback: volta a tirar a linha", async () => {
    await db.exec(voltar());
    const origem = await comercio(1);
    await rpc(U.mestre, "codex_trade", C, origem, destino, "p1", 1, null, randomUUID());
    expect(await itensDe(origem)).toEqual([]);
  });
});
