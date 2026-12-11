// PostgreSQL descartável: fixados de todos os catálogos (0058), por usuário e campanha.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, it, expect } from "vitest";
import { storageStub } from "./stub-storage";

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
let db: PGlite, cid: string;
const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const mestre = uid(1), jogador = uid(2), estranho = uid(3);
async function como(user: string, sql: string, args: unknown[] = []) {
  await db.exec("set role authenticated");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
  try { return (await db.query<Record<string, unknown>>(sql, args)).rows; } finally { await db.exec("reset role"); }
}
const rpc = async (user: string, fn: string, ...args: unknown[]) => (await como(user, `select public.${fn}(${args.map((_, i) => "$" + (i + 1)).join(",")}) as r`, args))[0]?.r;
beforeAll(async () => {
  db = new PGlite(); await db.exec(stub);
  for (const f of readdirSync(join(__dirname, "migrations")).filter(x => x.endsWith(".sql")).sort()) await db.exec(readFileSync(join(__dirname, "migrations", f), "utf8"));
  await db.query("insert into auth.users(id,email) values ($1,'m@x'),($2,'j@x'),($3,'e@x')", [mestre, jogador, estranho]);
  cid = (await como(mestre, "select public.create_campaign('Mesa','') as r"))[0].r as string;
  await db.query("insert into public.campaign_members(campaign_id,user_id,role) values ($1,$2,'jogador')", [cid, jogador]);
}, 120_000);
describe("0058: fixados de todos os catálogos", () => {
  it("aceita as oito seções, descarta ids inválidos e repetidos e mantém cada usuário no seu", async () => {
    expect(await rpc(jogador, "codex_pins_all_capability")).toBe(true);
    const u = uid(10), v = uid(11);
    await rpc(mestre, "codex_pins_save", cid, "itens", ["espada-longa", "escudo", "espada-longa", "inválido!"]);
    await rpc(mestre, "codex_pins_save", cid, "magias", ["bola-de-fogo"]);
    await rpc(mestre, "codex_pins_save", cid, "monstros", ["aboleth"]);
    await rpc(mestre, "codex_pins_save", cid, "documentos", [u, v]);
    await rpc(mestre, "codex_pins_save", cid, "encontros", [v]);
    await rpc(mestre, "codex_pins_save", cid, "locais", [u, "nao-e-uuid"]);
    expect(await rpc(mestre, "codex_pins_list", cid)).toEqual({ itens: ["espada-longa", "escudo"], magias: ["bola-de-fogo"], monstros: ["aboleth"], documentos: [u, v], encontros: [v], locais: [u] });
    expect(await rpc(jogador, "codex_pins_list", cid)).toEqual({});
    await expect(rpc(mestre, "codex_pins_save", cid, "diario", [u])).rejects.toThrow(/secao_invalida/);
    await expect(rpc(estranho, "codex_pins_save", cid, "itens", ["escudo"])).rejects.toThrow(/sem_permissao/);
  });
  it("não cria tabela nova", async () => {
    const t = await db.query<{ n: string }>("select table_name n from information_schema.tables where table_schema='public' and table_name like '%pin%'");
    expect(t.rows.map(r => r.n)).toEqual(["codex_user_pins"]);
  });
});
