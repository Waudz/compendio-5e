// Os rollbacks da 0053 e da 0054 devolvem as funções exatamente ao estado da 0052 (PGlite; ver cabeçalho de rls.test.ts).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { storageStub } from "./stub-storage";

const dir = join(__dirname, "migrations"), rb = join(__dirname, "rollback");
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
const ate = async (limite: string) => {
  const t = new PGlite(); await t.exec(stub);
  for (const f of readdirSync(dir).filter(f => f.endsWith(".sql") && f < limite).sort()) await t.exec(readFileSync(join(dir, f), "utf8"));
  return t;
};
const down = (n: string) => readFileSync(join(rb, readdirSync(rb).find(f => f.startsWith(n + "_"))!), "utf8");
const funcoes = async (t: PGlite) => (await t.query<{ nome: string; def: string; auth: boolean }>(
  "select n.nspname||'.'||p.proname||'('||pg_get_function_identity_arguments(p.oid)||')' as nome, pg_get_functiondef(p.oid) as def, has_function_privilege('authenticated', p.oid, 'execute') as auth from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private_ficha') order by 1")).rows;

describe("rollbacks da 0053 e da 0054", () => {
  it("revertidas da mais nova para a mais antiga, as funções e permissões voltam a ser as da 0052", async () => {
    const antes = await funcoes(await ate("0053"));
    const t = await ate("0055");
    await t.exec(down("0054")); await t.exec(down("0053"));
    expect(await funcoes(t)).toEqual(antes);
    expect((await t.query("select count(*)::int as n from pg_proc where proname in ('codex_exemplar_custom_capability','codex_item_props_capability')")).rows).toEqual([{ n: 0 }]);
  });
  it("a 0054 só é revertida com dados próprios do exemplar mediante confirmação, e pode ser reaplicada", async () => {
    const t = await ate("0055");
    await t.query("insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a')");
    await t.exec("set role authenticated; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);");
    const c = (await t.query<{ r: string }>("select public.create_campaign('M','') as r")).rows[0].r;
    await t.exec("reset role");
    await t.query("insert into public.codex_storages (campaign_id, name, kind, items) values ($1, 'Baú', 'deposito', $2)", [c, JSON.stringify([{ id: "a", itemId: "dagger", quantity: 1, raridade: "rare" }])]);
    await expect(t.exec(down("0054"))).rejects.toThrow(/rollback_0054_com_dados/);
    await t.exec("rollback");   // a recusa deixa a transação do script abortada
    expect((await t.query("select count(*)::int as n from pg_proc where proname = 'codex_item_props_capability'")).rows).toEqual([{ n: 1 }]);
    await t.exec("set compendio.confirmar_rollback_0054 = 'sim'"); await t.exec(down("0054"));
    expect((await t.query("select count(*)::int as n from pg_proc where proname = 'codex_item_props_capability'")).rows).toEqual([{ n: 0 }]);
    await t.exec(readFileSync(join(dir, readdirSync(dir).find(f => f.startsWith("0054_"))!), "utf8"));
    expect((await t.query("select count(*)::int as n from pg_proc where proname = 'codex_item_props_capability'")).rows).toEqual([{ n: 1 }]);
  });
});
