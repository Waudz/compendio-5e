// Migração 0098 (companheiro no inventário do grupo) em PostgreSQL em memória (PGlite). Dados FICTÍCIOS; não é o Supabase hospedado.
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
let db: PGlite, C: string, sett: string, cavalo: string;
async function as(uid: string | null, q: string, params: unknown[] = []): Promise<R> {
  await db.exec(`set role ${uid ? "authenticated" : "anon"}; select set_config('request.jwt.claim.sub', '${uid ?? ""}', false);`);
  try { return { rows: (await db.query<Record<string, unknown>>(q, params)).rows }; }
  catch (e) { return { rows: [], error: (e as Error).message }; }
  finally { await db.exec("reset role"); }
}
const rpc = (uid: string | null, fn: string, ...a: unknown[]) => as(uid, `select public.${fn}(${a.map((_, i) => `$${i + 1}`).join(",")}) as r`, a);
const real = { mode: "real" };

const grupo = async (uid: string) => { const r = await rpc(uid, "codex_grupo", C); if (r.error) throw new Error(r.error); return r.rows[0].r as { personagens: { id: string; nome: string; coins: Record<string, number> }[] }; };
const mover = (uid: string, alvo: string, pegar: boolean, moedas: unknown) =>
  as(uid, "select public.codex_grupo_mover($1, $2, $3, '[]'::jsonb, $4::jsonb, $5::uuid) as r", [C, alvo, pegar, JSON.stringify(moedas), randomUUID()]);
const npc = async (title: string, fields: Record<string, string>) => (await rpc(U.mestre, "codex_save", C, null, 0, JSON.stringify({ category: "npc", systemId: "dnd5e-2014", title, description: [], fields, sheet: [] }))).rows[0].r as string;

beforeAll(async () => {
  db = new PGlite(); await db.exec(stub);
  for (const f of readdirSync(dir).filter(f => f.endsWith(".sql")).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  for (const [n, id] of Object.entries(U)) await db.query("insert into auth.users (id, email) values ($1, $2)", [id, `${n}@exemplo.com`]);
  C = (await rpc(U.mestre, "create_campaign", "Mesa", "")).rows[0].r as string;
  const codigo = (await rpc(U.mestre, "create_invite", C, 10, 7)).rows[0].r as string;
  await rpc(U.ana, "join_campaign", codigo);
  sett = await npc("Sett", { companion: "sim" });
  cavalo = await npc("Cavalo", {});
  await rpc(U.mestre, "codex_grupo", C);
  await db.query("update public.codex_storages set coins = '{\"gp\": 10}'::jsonb where campaign_id = $1 and kind = 'grupo'", [C]);
}, 120_000);

describe("companheiro no inventário do grupo (0098)", () => {
  it("o mestre vê só os NPCs companheiros; o jogador não vê nenhum", async () => {
    expect((await grupo(U.mestre)).personagens.map(p => p.nome)).toEqual(["Sett"]);
    expect((await grupo(U.ana)).personagens).toEqual([]);
  });
  it("o mestre pega e guarda moedas pelo companheiro; NPC comum e jogador são recusados", async () => {
    expect((await mover(U.mestre, sett, true, { gp: 4 })).error).toBeUndefined();
    expect((await grupo(U.mestre)).personagens[0].coins.gp).toBe(4);
    expect((await mover(U.mestre, sett, false, { gp: 1 })).error).toBeUndefined();
    expect((await grupo(U.mestre)).personagens[0].coins.gp).toBe(3);
    expect((await mover(U.mestre, cavalo, true, { gp: 1 })).error).toMatch(/personagem_indisponivel/);
    expect((await mover(U.ana, sett, true, { gp: 1 })).error).toMatch(/personagem_indisponivel/);
  });
});
