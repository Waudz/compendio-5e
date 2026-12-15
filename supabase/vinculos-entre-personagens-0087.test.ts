// PostgreSQL descartável: a 0087 arquiva e remove só as ligações personagem↔personagem. Nenhuma conexão com produção.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, afterAll, describe, it, expect } from "vitest";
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
const sql = (...p: string[]) => readFileSync(join(__dirname, ...p), "utf8");
const arquivo = "0087_arquivar_vinculos_entre_personagens";
let db: PGlite;
const q = async <T = Record<string, unknown>>(t: string, a: unknown[] = []) => (await db.query<T>(t, a)).rows;

beforeAll(async () => {
  db = new PGlite(); await db.exec(stub);
  for (const f of readdirSync(join(__dirname, "migrations")).filter(x => x.endsWith(".sql")).sort()) { if (f >= arquivo) break; await db.exec(sql("migrations", f)); }
}, 60000);
afterAll(async () => { await db?.close(); });

describe("arquivar vínculos entre personagens (0087)", () => {
  it("remove só personagem↔personagem, guarda cópia e o rollback devolve", async () => {
    const dono = "00000000-0000-4000-8000-000000000001";
    await q("insert into auth.users(id,email) values($1,'s@example.invalid')", [dono]);
    await db.exec("set role authenticated"); await db.query("select set_config('request.jwt.claim.sub',$1,false)", [dono]);
    const c = (await q<{ r: string }>("select public.create_campaign('A','') as r"))[0].r; await db.exec("reset role");
    const nota = async (kind: string, t: string) => (await q<{ id: string }>("insert into public.notes(campaign_id,owner_id,kind,title,visibility) values($1,$2,$3,$4,'campaign') returning id", [c, dono, kind, t]))[0].id;
    const [n1, n2, ch, loc, doc] = [await nota("npc", "Dain"), await nota("npc", "Sett"), await nota("character", "Lydia"), await nota("location", "Vila"), await nota("diary", "Diário")];
    const ligar = (a: string, b: string, kind: string) => q("insert into public.codex_links(campaign_id,source_id,target_id,relation,kind,inverse) values($1,$2,$3,'R',$4,'R')", [c, a, b, kind]);
    await ligar(n1, n2, "ally"); await ligar(n2, ch, "sibling"); await ligar(n1, loc, "resident"); await ligar(ch, doc, "related");
    await db.exec(sql("migrations", arquivo + ".sql"));
    expect((await q("select kind from public.codex_links order by kind")).map(r => r.kind)).toEqual(["related", "resident"]);
    expect((await q("select kind from public.codex_links_arquivo order by kind")).map(r => r.kind)).toEqual(["ally", "sibling"]);
    await db.exec(sql("migrations", arquivo + ".sql")); // idempotente
    expect((await q("select count(*)::int n from public.codex_links_arquivo"))[0].n).toBe(2);
    await db.exec(sql("rollback", arquivo + "_down.sql"));
    expect((await q("select count(*)::int n from public.codex_links"))[0].n).toBe(4);
  });
});
