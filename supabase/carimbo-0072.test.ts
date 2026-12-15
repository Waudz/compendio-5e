// PostgreSQL descartável: o carimbo do Compêndio (0072) muda quando a lista muda e só quando muda; só membros leem.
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

let db: PGlite, cid: string;
const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const mestre = uid(1), jogador = uid(2), estranho = uid(3);
async function como(user: string, sql: string, args: unknown[] = []) {
  await db.exec("set role authenticated");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
  try { return (await db.query<Record<string, unknown>>(sql, args)).rows; } finally { await db.exec("reset role"); }
}
const rpc = async (user: string, fn: string, ...args: unknown[]) => (await como(user, `select public.${fn}(${args.map((_, i) => "$" + (i + 1)).join(",")}) as r`, args))[0]?.r;
const carimbo = (user: string) => rpc(user, "codex_list_stamp", cid) as Promise<string>;
const salvar = (id: string | null, versao: number, titulo: string) => rpc(mestre, "codex_save", cid, id, versao, JSON.stringify({ category: "npc", systemId: "dnd5e-2014", title: titulo, description: [], secret: "", fields: {} })) as Promise<string>;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(stub);
  for (const f of readdirSync(join(__dirname, "migrations")).filter(x => x.endsWith(".sql")).sort()) await db.exec(readFileSync(join(__dirname, "migrations", f), "utf8"));
  for (let i = 1; i <= 3; i++) await db.query("insert into auth.users(id,email) values($1,$2)", [uid(i), `s${i}@example.invalid`]);
  cid = (await como(mestre, "select public.create_campaign('A','') as r"))[0].r as string;
  await db.query("insert into public.campaign_members(campaign_id,user_id,role) values($1,$2,'jogador')", [cid, jogador]);
}, 120_000);
afterAll(async () => { await db.close(); });

describe("0072: carimbo do Compêndio", () => {
  it("é estável sem mudanças e muda com criação, edição, revelação e vínculo", async () => {
    const vazio = await carimbo(mestre);
    expect(vazio).toMatch(/^[0-9a-f]{32}$/);
    expect(await carimbo(mestre)).toBe(vazio);
    const a = await salvar(null, 0, "Dain");
    const criado = await carimbo(mestre);
    expect(criado).not.toBe(vazio);
    expect(await carimbo(mestre)).toBe(criado);
    await salvar(a, 1, "Dain Escudo-de-Ferro");
    const editado = await carimbo(mestre);
    expect(editado).not.toBe(criado);
    const jogadorAntes = await carimbo(jogador);
    await db.query("update public.campaign_codex set visible=true, revealed=array['name'] where id=$1", [a]);
    expect(await carimbo(jogador)).not.toBe(jogadorAntes);
    const b = await salvar(null, 0, "Brann");
    const antesDoVinculo = await carimbo(mestre);
    await db.query("insert into public.codex_links(campaign_id,source_id,target_id) values($1,$2,$3)", [cid, a, b]);
    expect(await carimbo(mestre)).not.toBe(antesDoVinculo);
  });
  it("mestre e jogador têm carimbos diferentes (listas diferentes); estranho e anônimo são recusados", async () => {
    expect(await carimbo(mestre)).not.toBe(await carimbo(jogador));
    await expect(carimbo(estranho)).rejects.toThrow(/sem_permissao/);
    await expect(como("", "select public.codex_list_stamp($1)", [cid])).rejects.toThrow();
  });
});
