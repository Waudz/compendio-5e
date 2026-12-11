// PostgreSQL descartável: a política real do armazenamento, com contas sintéticas de mestre e jogador.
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

let db: PGlite, cid: string, npc: string, heroi: string;
const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const mestre = uid(1), jogador = uid(2);
const arquivo = (n: number) => `${cid}/${uid(100 + n)}`;
async function como(user: string, sql: string, args: unknown[] = []) {
  await db.exec("set role authenticated");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
  try { return (await db.query<Record<string, unknown>>(sql, args)).rows; } finally { await db.exec("reset role"); }
}
const visiveis = async (user: string) => (await como(user, "select name from storage.objects where bucket_id='campaign-assets' order by name")).map(r => r.name);
const ficha = (id: string, portrait: string) => db.query(
  "insert into public.character_sheets(character_id,campaign_id,owner_id,draft) values($1,$2,$3,$4::jsonb) on conflict(character_id) do update set draft=excluded.draft",
  [id, cid, mestre, JSON.stringify({ id, name: "x", ruleset: "5e-2014", portrait })]);
const nota = async (kind: string) => (await db.query<{ id: string }>("insert into public.notes(owner_id,campaign_id,kind,title,meta) values($1,$2,$3,'x','{\"guiado\":true}') returning id", [mestre, cid, kind])).rows[0].id;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(stub);
  const arquivos = readdirSync(join(__dirname, "migrations")).filter(x => x.endsWith(".sql")).sort();
  for (const f of arquivos.filter(f => f < "0056")) await db.exec(readFileSync(join(__dirname, "migrations", f), "utf8"));
  for (let i = 1; i <= 2; i++) await db.query("insert into auth.users(id,email) values($1,$2)", [uid(i), `s${i}@example.invalid`]);
  cid = (await como(mestre, "select public.create_campaign('A','') as r"))[0].r as string;
  await db.query("insert into public.campaign_members(campaign_id,user_id,role) values($1,$2,'jogador')", [cid, jogador]);
  for (let n = 1; n <= 3; n++) await db.query("insert into storage.objects(bucket_id,name) values('campaign-assets',$1)", [arquivo(n)]);
  npc = await nota("npc"); heroi = await nota("character");
  await ficha(npc, `storage:${arquivo(1)}#enq=1.5,50,50`);   // já existia antes da migração
  await ficha(heroi, `storage:${arquivo(2)}`);
  await db.exec(readFileSync(join(__dirname, "migrations", arquivos.find(f => f.startsWith("0056"))!), "utf8"));
}, 120_000);
afterAll(async () => { await db.close(); });

describe("0056: retrato de NPC no armazenamento", () => {
  it("o jogador não lê o retrato do NPC; o mestre lê tudo; aventureiros e demais imagens seguem visíveis", async () => {
    expect(await visiveis(mestre)).toEqual([arquivo(1), arquivo(2), arquivo(3)]);
    expect(await visiveis(jogador)).toEqual([arquivo(2), arquivo(3)]);
  });
  it("trocar o retrato mantém o anterior restrito e restringe o novo, sem apagar arquivo", async () => {
    await ficha(npc, `storage:${arquivo(3)}`);
    expect(await visiveis(jogador)).toEqual([arquivo(2)]);
    await ficha(npc, "");
    expect(await visiveis(jogador)).toEqual([arquivo(2)]);
    expect(await visiveis(mestre)).toHaveLength(3);
  });
  it("o jogador não alcança a lista interna de retratos restritos", async () => {
    await expect(como(jogador, "select * from private.retratos_de_npc")).rejects.toThrow();
  });
  it("a cópia do registro só chega ao jogador enquanto o mestre libera o retrato; ocultar não apaga", async () => {
    const chamar = async (user: string, fn: string, ...args: unknown[]) => (await como(user, `select public.${fn}(${args.map((_, i) => "$" + (i + 1)).join(",")}) as r`, args))[0]?.r;
    const dados = { category: "npc", systemId: "dnd5e-2014", title: "Mira", description: [], secret: "", fields: {} };
    const id = await chamar(mestre, "codex_save", cid, null, 0, JSON.stringify(dados)) as string;
    const caminho = `${cid}/${id}/${uid(200)}`;
    await como(mestre, "insert into storage.objects(bucket_id,name) values('codex-assets',$1)", [caminho]);
    const versao = async () => (await db.query<{ version: number }>("select version from public.campaign_codex where id=$1", [id])).rows[0].version;
    await chamar(mestre, "codex_save", cid, id, await versao(), JSON.stringify({ ...dados, imagePath: caminho }));
    const le = async (user: string) => (await como(user, "select name from storage.objects where bucket_id='codex-assets'")).length;
    const noCompendio = async () => ((await chamar(jogador, "codex_list", cid)) as { id: string; imagePath?: string }[]).find(e => e.id === id);
    const revelar = async (chaves: string[]) => como(mestre, "select public.codex_reveal($1,$2,$3,$4,$5,'{}'::jsonb)", [cid, id, await versao(), true, chaves]);
    expect(await le(jogador)).toBe(0);
    await revelar(["name"]);
    expect([await le(jogador), (await noCompendio())?.imagePath]).toEqual([0, undefined]);
    await revelar(["name", "image"]);
    expect([await le(jogador), (await noCompendio())?.imagePath]).toEqual([1, caminho]);
    await revelar(["name"]);
    expect([await le(jogador), (await noCompendio())?.imagePath, await le(mestre)]).toEqual([0, undefined, 1]);
  });
});
