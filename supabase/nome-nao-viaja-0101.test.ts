// Migração 0101 em PostgreSQL em memória (PGlite). Dados FICTÍCIOS; não é o Supabase hospedado.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { storageStub } from "./stub-storage";

const dir = join(__dirname, "migrations");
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
let db: PGlite;
const real = { mode: "real" };
const meta = { identidadePublica: { settings: { imageUrl: null, title: "", name: real, surname: real, race: real, characterClass: real, level: real, description: "" }, card: {} } };
const card = async (ficha: Record<string, unknown>) => (await db.query<{ c: Record<string, unknown> }>("select (private_ficha.projetar($1::jsonb, $2::jsonb, gen_random_uuid())) -> 'card' as c", [JSON.stringify(meta), JSON.stringify(ficha)])).rows[0].c;

beforeAll(async () => { db = new PGlite(); await db.exec(stub); for (const f of readdirSync(dir).filter(f => f.endsWith(".sql")).sort()) await db.exec(readFileSync(join(dir, f), "utf8")); });
afterAll(async () => { await db.close(); });

describe("0101: o nome real não viaja quando a exibição é só a alcunha", () => {
  it("exibição alias com alcunha: o cartão público não traz o nome", async () => {
    const c = await card({ name: "Aelarion Silvaris", nickname: "Caleb Hawke", nameDisplay: "alias" });
    expect(c.name ?? null).toBeNull();
    expect(c.title).toBe("Caleb Hawke");
    expect(JSON.stringify(c)).not.toContain("Aelarion");
  });
  it("sem alcunha, ou com exibição normal, o nome segue publicado", async () => {
    expect((await card({ name: "Thorin", nickname: "", nameDisplay: "alias" })).name).toBe("Thorin");
    expect((await card({ name: "Thorin", nickname: "Escudo", nameDisplay: "both" })).name).toBe("Thorin");
    expect((await card({ name: "Thorin", nickname: "Escudo" })).name).toBe("Thorin");
  });
});
