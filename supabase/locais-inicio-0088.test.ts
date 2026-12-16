// PostgreSQL descartável: locais em destaque no Início (0088).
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
let db: PGlite, cid: string, aberto: string, oculto: string, npc: string;
const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const mestre = uid(1), jogador = uid(2), estranho = uid(3);
async function como(user: string, sql: string, args: unknown[] = []) {
  await db.exec("set role authenticated");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
  try { return (await db.query<Record<string, unknown>>(sql, args)).rows; } finally { await db.exec("reset role"); }
}
const rpc = async (user: string, fn: string, ...args: unknown[]) => (await como(user, `select public.${fn}(${args.map((_, i) => "$" + (i + 1)).join(",")}) as r`, args))[0]?.r;
const criar = async (categoria: string, titulo: string) => {
  const r = await como(mestre, "select public.codex_save($1,null,0,$2::jsonb) as r", [cid, JSON.stringify({ category: categoria, systemId: "dnd5e-2014", title: titulo, fields: {}, sheet: [] })]);
  return ((r[0].r as { id?: string })?.id ?? (r[0].r as string)) as string;
};
beforeAll(async () => {
  db = new PGlite(); await db.exec(stub);
  for (const f of readdirSync(join(__dirname, "migrations")).filter(x => x.endsWith(".sql")).sort()) await db.exec(readFileSync(join(__dirname, "migrations", f), "utf8"));
  await db.query("insert into auth.users(id,email) values ($1,'m@x'),($2,'j@x'),($3,'e@x')", [mestre, jogador, estranho]);
  cid = (await como(mestre, "select public.create_campaign('Mesa','') as r"))[0].r as string;
  await db.query("insert into public.campaign_members(campaign_id,user_id,role) values ($1,$2,'jogador')", [cid, jogador]);
  aberto = await criar("location", "Taverna");
  oculto = await criar("location", "Cripta");
  npc = await criar("npc", "Ana");
  await db.query("update public.campaign_codex set visible=true where id=$1", [aberto]);
  await db.query("update public.campaign_codex set visible=false where id=$1", [oculto]);
}, 120_000);
describe("0088: locais do Início", () => {
  it("mestre grava; jogador só recebe os visíveis; ordem mantida; inválidos e repetidos saem", async () => {
    expect(await rpc(jogador, "codex_home_locations_capability")).toBe(true);
    await rpc(mestre, "codex_home_locations_save", cid, [oculto, aberto, aberto, npc, "lixo", uid(99)]);
    expect(await rpc(mestre, "codex_home_locations_list", cid)).toEqual([oculto, aberto]);
    expect(await rpc(jogador, "codex_home_locations_list", cid)).toEqual([aberto]);
    await rpc(mestre, "codex_home_locations_save", cid, [aberto, oculto]);
    expect(await rpc(mestre, "codex_home_locations_list", cid)).toEqual([aberto, oculto]);
  });
  it("jogador não grava e estranho não lê", async () => {
    await expect(rpc(jogador, "codex_home_locations_save", cid, [aberto])).rejects.toThrow(/sem_permissao/);
    await expect(rpc(estranho, "codex_home_locations_list", cid)).rejects.toThrow(/sem_permissao/);
  });
});
