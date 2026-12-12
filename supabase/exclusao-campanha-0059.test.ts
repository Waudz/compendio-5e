// PostgreSQL descartável: exclusão de campanha com fichas (0059). Nenhuma conexão com produção.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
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
const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const mestre = uid(1), ana = uid(2), fora = uid(3);
type Row = Record<string, unknown>;
const oculto = { mode: "hidden" }, real = { mode: "real" };
const meta = { identidadePublica: { settings: { imageUrl: null, title: "", name: real, surname: real, race: oculto, characterClass: real, level: real, description: "Descrição pública" }, card: { imageUrl: null, title: "", name: "x", surname: null, race: null, characterClass: null, level: null, description: "" } } };
const ficha = (nome: string) => ({ id: "x", name: nome, nickname: "Alcunha de " + nome, level: 3, classId: "fighter", publicLabels: { race: "Anão", characterClass: "Guerreiro" }, inventory: [{ id: "i1", itemId: "longsword", quantity: 1, equipped: false, origin: "acquired" }], currentHp: 13, story: { historia: "História de " + nome } });

async function montar(ate?: string) {
  const db = new PGlite(); await db.exec(stub);
  for (const f of readdirSync(join(__dirname, "migrations")).filter(x => x.endsWith(".sql")).sort()) { if (ate && f >= ate) break; await db.exec(sql("migrations", f)); }
  for (let i = 1; i <= 3; i++) await db.query("insert into auth.users(id,email) values($1,$2)", [uid(i), `sintetico${i}@example.invalid`]);
  return db;
}
async function como(db: PGlite, user: string, texto: string, args: unknown[] = []) {
  await db.exec("set role authenticated"); await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
  try { return { rows: (await db.query<Row>(texto, args)).rows, error: undefined as string | undefined }; }
  catch (e) { return { rows: [] as Row[], error: (e as Error).message }; }
  finally { await db.exec("reset role"); }
}
async function campanhaComFicha(db: PGlite) {
  const c = (await como(db, mestre, "select public.create_campaign('Valebruma','') as r")).rows[0]!.r as string;
  const convite = (await como(db, mestre, "select public.create_invite($1,5,7) as r", [c])).rows[0]!.r;
  await como(db, ana, "select public.join_campaign($1)", [convite]);
  const f = await como(db, ana, "select * from public.create_guided_character($1,'x',$2::jsonb,true,$3::jsonb)", [c, JSON.stringify(meta), JSON.stringify(ficha("Lyra"))]);
  expect(f.error).toBeUndefined();
  return c;
}

describe("exclusão de campanha com fichas", () => {
  let antes: PGlite, depois: PGlite;
  beforeAll(async () => { antes = await montar("0059"); depois = await montar(); }, 120000);
  afterAll(async () => { await antes?.close(); await depois?.close(); });

  it("sem a 0059, o DELETE direto do mestre falha pela restrição das fichas (causa do erro)", async () => {
    const c = await campanhaComFicha(antes);
    const r = await como(antes, mestre, "delete from public.campaigns where id=$1 returning id", [c]);
    expect(r.error).toMatch(/character_sheets|foreign key|violates/i);
    expect((await antes.query("select 1 from public.campaigns where id=$1", [c])).rows).toHaveLength(1);
  });

  it("com a 0059, o mestre exclui a campanha e tudo o que era dela; outras campanhas ficam intactas", async () => {
    const c = await campanhaComFicha(depois);
    const outra = (await como(depois, fora, "select public.create_campaign('Outra','') as r")).rows[0]!.r as string;
    expect((await como(depois, ana, "select public.delete_campaign($1)", [c])).error).toContain("sem_permissao");   // jogador
    expect((await como(depois, fora, "select public.delete_campaign($1)", [c])).error).toContain("sem_permissao");   // estranho
    expect((await depois.query("select 1 from public.campaigns where id=$1", [c])).rows).toHaveLength(1);
    expect((await como(depois, mestre, "select public.delete_campaign($1)", [c])).error).toBeUndefined();
    for (const t of ["campaigns", "campaign_members", "notes", "character_sheets"]) {
      const col = t === "campaigns" ? "id" : "campaign_id";
      expect((await depois.query(`select 1 from public.${t} where ${col}=$1`, [c])).rows, t).toHaveLength(0);
    }
    expect((await depois.query("select 1 from public.campaigns where id=$1", [outra])).rows).toHaveLength(1);
    expect((await como(depois, mestre, "select public.delete_campaign($1)", [c])).error).toContain("sem_permissao");  // já não existe
  });
});
