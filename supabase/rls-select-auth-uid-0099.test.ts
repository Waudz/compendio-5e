// Migração 0099 (auth.uid() em select nas políticas) em PostgreSQL em memória (PGlite). Dados FICTÍCIOS; não é o Supabase hospedado.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { storageStub } from "./stub-storage";

const dir = join(__dirname, "migrations");
const U = { mestre: "00000000-0000-0000-0000-00000000000a", ana: "00000000-0000-0000-0000-00000000000b", fora: "00000000-0000-0000-0000-00000000000d" };
const POLITICAS = ["profiles_select", "profiles_update", "members_delete", "notes_insert", "notes_update", "notes_delete", "shares_select", "shares_delete", "codex_notifications_read", "codex_notifications_seen", "pins_proprios"];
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
let db: PGlite, C: string;
async function as(uid: string, q: string, params: unknown[] = []) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false);`);
  try { return { rows: (await db.query<Record<string, unknown>>(q, params)).rows }; }
  catch (e) { return { rows: [] as Record<string, unknown>[], error: (e as Error).message }; }
  finally { await db.exec("reset role"); }
}
const definicoes = async () => (await db.query<{ policyname: string; qual: string | null; with_check: string | null }>(
  "select policyname, qual, with_check from pg_policies where policyname = any($1)", [POLITICAS])).rows;
const usaSelect = (t: string | null) => !t || !/auth\.uid\(\)/.test(t.replace(/\(\s*SELECT auth\.uid\(\) AS uid\s*\)/gi, ""));

beforeAll(async () => {
  db = new PGlite(); await db.exec(stub);
  for (const f of readdirSync(dir).filter(f => f.endsWith(".sql")).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  for (const [n, id] of Object.entries(U)) await db.query("insert into auth.users (id, email) values ($1, $2)", [id, `${n}@exemplo.com`]);
  const r = await as(U.mestre, "select public.create_campaign($1, $2) as r", ["Mesa", ""]);
  C = r.rows[0].r as string;
});

describe("0099: políticas com (select auth.uid())", () => {
  it("as 11 políticas existem e nenhuma usa auth.uid() fora do select", async () => {
    const d = await definicoes();
    expect(d.map(x => x.policyname).sort()).toEqual([...POLITICAS].sort());
    for (const p of d) { expect(usaSelect(p.qual), `${p.policyname} using`).toBe(true); expect(usaSelect(p.with_check), `${p.policyname} check`).toBe(true); }
  });

  it("o acesso não mudou: cada um mexe só no que é seu", async () => {
    // perfil: só o próprio
    expect((await as(U.mestre, "update public.profiles set display_name = 'Mestre Teste' where id = $1 returning id", [U.mestre])).rows).toHaveLength(1);
    expect((await as(U.fora, "update public.profiles set display_name = 'X' where id = $1 returning id", [U.mestre])).rows).toHaveLength(0);
    // nota pessoal: só o dono edita e apaga
    const n = await as(U.mestre, "insert into public.notes (title, body) values ('Minha nota', '') returning id, owner_id");
    expect(n.error, n.error).toBeUndefined();
    const id = n.rows[0].id as string;
    expect((await as(U.fora, "update public.notes set title = 'Roubada' where id = $1 returning id", [id])).rows).toHaveLength(0);
    expect((await as(U.fora, "delete from public.notes where id = $1 returning id", [id])).rows).toHaveLength(0);
    expect((await as(U.mestre, "update public.notes set title = 'Editada' where id = $1 returning id", [id])).rows).toHaveLength(1);
    expect(n.rows[0].owner_id).toBe(U.mestre);   // o dono vem de auth.uid() (default da coluna) e a política de insert confere
    expect((await as(U.mestre, "delete from public.notes where id = $1 returning id", [id])).rows).toHaveLength(1);
    // fixados: só os próprios e só de quem é da campanha
    expect((await as(U.fora, "insert into public.codex_user_pins (campaign_id, user_id, section, ids) values ($1, $2, 'locais', '{}')", [C, U.fora])).error).toBeTruthy();
  });

  it("o rollback devolve as políticas ao texto anterior e a migração pode ser reaplicada", async () => {
    await db.exec(readFileSync(join(__dirname, "rollback", "0099_politicas_auth_uid_em_select_down.sql"), "utf8"));
    for (const p of await definicoes()) expect(`${p.qual ?? ""}${p.with_check ?? ""}`, p.policyname).not.toMatch(/SELECT auth\.uid\(\)/i);
    await db.exec(readFileSync(join(dir, "0099_politicas_auth_uid_em_select.sql"), "utf8"));
    for (const p of await definicoes()) { expect(usaSelect(p.qual)).toBe(true); expect(usaSelect(p.with_check)).toBe(true); }
  });
});
