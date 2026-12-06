// Banco local descartável (PGlite): 0032 (posse não é permissão de leitura de documento). Dados FICTÍCIOS.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { storageStub } from "./stub-storage";

const stub = `
create role anon nologin; create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;
` + storageStub;
const ler = (...p: string[]) => readFileSync(join(__dirname, ...p), "utf8");
let db: PGlite;
const fonte = async (nome: string) => (await db.query<{ f: string }>("select pg_get_functiondef($1::regprocedure) as f", [nome])).rows[0].f;

beforeAll(async () => {
  db = new PGlite(); await db.exec(stub);
  for (const f of readdirSync(join(__dirname, "migrations")).filter(f => f.endsWith(".sql")).sort()) await db.exec(ler("migrations", f));
}, 120000);

describe("0032", () => {
  it("ler documento deixa de depender de quem está com o exemplar, e a reversão restaura", async () => {
    expect(await fonte("public.codex_documents(uuid)")).toContain("and (mestre or c.visible)");
    expect(await fonte("public.codex_asset_access(text,boolean)")).not.toContain("documento_com");
    expect(await fonte("private_ficha.eh_documento(uuid)")).toContain("not in ('Item mágico','Artefato'");
    await db.exec(ler("rollback", "0032_documentos_leitura_down.sql"));
    expect(await fonte("public.codex_asset_access(text,boolean)")).toContain("documento_com");
    await db.exec(ler("migrations", "0032_documentos_leitura.sql"));
  });
});
