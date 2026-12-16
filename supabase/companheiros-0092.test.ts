// Migração 0092 em PostgreSQL em memória (PGlite). Dados FICTÍCIOS; não é o Supabase hospedado.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { storageStub } from "./stub-storage";

const dir = join(__dirname, "migrations");
const U = { mestre: "00000000-0000-0000-0000-00000000000a", ana: "00000000-0000-0000-0000-00000000000b", fora: "00000000-0000-0000-0000-00000000000d" };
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
async function as(uid: string, q: string, params: unknown[] = []): Promise<R> {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false);`);
  try { return { rows: (await db.query<Record<string, unknown>>(q, params)).rows }; }
  catch (e) { return { rows: [], error: (e as Error).message }; }
  finally { await db.exec("reset role"); }
}
const rpc = (uid: string, fn: string, ...a: unknown[]) => as(uid, `select public.${fn}(${a.map((_, i) => `$${i + 1}`).join(",")}) as r`, a);
const salvar = async (category: string, title: string, fields: Record<string, string>) => {
  const r = await rpc(U.mestre, "codex_save", C, null, 0, JSON.stringify({ category, systemId: "dnd5e-2014", title, fields, sheet: [] }));
  if (r.error) throw Error(r.error);
  return r.rows[0].r as string;
};
const liberar = (id: string) => db.query("update public.campaign_codex set revealed=array['name'], visible=true where id=$1", [id]);
const lista = async (uid: string) => { const r = await rpc(uid, "codex_companions_list", C); return { erro: r.error, ids: (r.rows[0]?.r as string[] | undefined) ?? [] }; };

let visivel: string, oculto: string, comum: string, local: string;
beforeAll(async () => {
  db = new PGlite(); await db.exec(stub);
  for (const f of readdirSync(dir).filter(f => f.endsWith(".sql")).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  for (const [n, id] of Object.entries(U)) await db.query("insert into auth.users(id,email)values($1,$2)", [id, n + "@example.test"]);
  C = (await rpc(U.mestre, "create_campaign", "Mesa de teste", "")).rows[0].r as string;
  const invite = (await rpc(U.mestre, "create_invite", C, 10, 7)).rows[0].r;
  await rpc(U.ana, "join_campaign", invite);
  visivel = await salvar("npc", "Sett", { companion: "sim", occupation: "Guarda" }); await liberar(visivel);
  oculto = await salvar("npc", "Segredo", { companion: "sim" });
  comum = await salvar("npc", "Bren", { occupation: "Cozinheiro" }); await liberar(comum);
  local = await salvar("location", "Torre", { companion: "sim" }); await liberar(local);
}, 120000);
afterAll(async () => { await db?.close(); });

describe("Companheiros do grupo 0092", () => {
  it("o mestre recebe todos os NPCs companheiros", async () => {
    const r = await lista(U.mestre);
    expect(r.erro).toBeUndefined();
    expect(r.ids.sort()).toEqual([visivel, oculto].sort());
  });
  it("o jogador recebe só os que já pode ver; NPC comum e outras categorias ficam de fora", async () => {
    const r = await lista(U.ana);
    expect(r.erro).toBeUndefined();
    expect(r.ids).toEqual([visivel]);
  });
  it("quem não é da campanha é recusado", async () => {
    expect((await lista(U.fora)).erro).toMatch(/sem_permissao/);
  });
  it("a capacidade existe e o rollback remove só as funções novas", async () => {
    expect((await rpc(U.ana, "codex_companions_capability")).rows[0].r).toBe(true);
    await db.exec(readFileSync(join(__dirname, "rollback", "0092_companheiros_do_grupo_down.sql"), "utf8"));
    expect((await rpc(U.ana, "codex_companions_capability")).error).toBeTruthy();
    const resto = await db.query("select count(*)::int as n from public.campaign_codex where campaign_id=$1", [C]);
    expect((resto.rows[0] as { n: number }).n).toBe(4);
  });
});
