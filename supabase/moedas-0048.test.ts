// Migração 0048 (PROPOSTA) em PostgreSQL em memória (PGlite). Dados FICTÍCIOS; não é o Supabase hospedado.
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
let db: PGlite, C: string, thorin: string, lyra: string;
async function as(uid: string | null, q: string, params: unknown[] = []): Promise<R> {
  await db.exec(`set role ${uid ? "authenticated" : "anon"}; select set_config('request.jwt.claim.sub', '${uid ?? ""}', false);`);
  try { return { rows: (await db.query<Record<string, unknown>>(q, params)).rows }; }
  catch (e) { return { rows: [], error: (e as Error).message }; }
  finally { await db.exec("reset role"); }
}
const rpc = (uid: string, fn: string, ...a: unknown[]) => as(uid, `select public.${fn}(${a.map((_, i) => `$${i + 1}`).join(",")}) as r`, a);
const real = { mode: "real" };
const meta = { identidadePublica: { settings: { imageUrl: null, title: "", name: real, surname: real, race: real, characterClass: real, level: real, description: "" }, card: { imageUrl: null, title: "", name: "x", surname: null, race: "x", characterClass: "x", level: "1", description: "" } } };
async function criar(uid: string, name: string, currency: Record<string, number>) {
  const draft = { id: "p", name, level: 3, publicLabels: { race: "Anão", characterClass: "Guerreiro" }, inventory: [], currentHp: 20, temporaryHp: 0, currency };
  const r = await as(uid, "select * from public.create_guided_character($1, 'x', $2::jsonb, false, $3::jsonb)", [C, JSON.stringify(meta), JSON.stringify(draft)]);
  if (r.error) throw new Error(r.error);
  return r.rows[0].character_id as string;
}
const ficha = async (id: string) => (await db.query<{ draft: { currency: Record<string, number>; play?: { historico?: { texto: string }[] } } }>("select draft from public.character_sheets where character_id = $1", [id])).rows[0].draft;
const mover = (uid: string | null, de: string, para: string, moeda: string, q: number, op: string = randomUUID()) => as(uid, "select public.codex_coin_transfer($1, $2, $3, $4, $5::uuid) as r", [de, para, moeda, q, op]);

beforeAll(async () => {
  db = new PGlite(); await db.exec(stub);
  for (const f of readdirSync(dir).filter(f => f.endsWith(".sql")).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  for (const [n, id] of Object.entries(U)) await db.query("insert into auth.users (id, email) values ($1, $2)", [id, `${n}@exemplo.com`]);
  C = (await rpc(U.mestre, "create_campaign", "Mesa", "")).rows[0].r as string;
  const codigo = (await rpc(U.mestre, "create_invite", C, 10, 7)).rows[0].r as string;
  for (const u of [U.ana, U.caio]) await rpc(u, "join_campaign", codigo);
  thorin = await criar(U.ana, "Thorin", { gp: 10, sp: 3 });
  lyra = await criar(U.caio, "Lyra", { gp: 1 });
}, 120_000);

describe("transferência de moedas", () => {
  it("o dono envia: os dois saldos e o histórico mudam juntos, e repetir a operação não envia de novo", async () => {
    const op = randomUUID();
    expect((await mover(U.ana, thorin, lyra, "gp", 4, op)).error).toBeUndefined();
    expect((await mover(U.ana, thorin, lyra, "gp", 4, op)).error).toBeUndefined();
    expect((await ficha(thorin)).currency).toEqual({ cp: 0, sp: 3, ep: 0, gp: 6, pp: 0 });
    expect((await ficha(lyra)).currency.gp).toBe(5);
    expect((await ficha(thorin)).play?.historico?.[0].texto).toBe("Enviou 4 PO para Lyra");
    expect((await ficha(lyra)).play?.historico?.[0].texto).toBe("Recebeu 4 PO de Thorin");
  });
  it("recusa saldo insuficiente, valores inválidos e o mesmo personagem, sem alterar nada", async () => {
    expect((await mover(U.ana, thorin, lyra, "gp", 99)).error).toContain("moedas_insuficientes");
    expect((await mover(U.ana, thorin, lyra, "gp", 0)).error).toContain("operacao_invalida");
    expect((await mover(U.ana, thorin, lyra, "xx", 1)).error).toContain("operacao_invalida");
    expect((await mover(U.ana, thorin, thorin, "gp", 1)).error).toContain("operacao_invalida");
    expect((await ficha(thorin)).currency.gp).toBe(6);
  });
  it("só o dono ou o mestre tiram moedas da ficha; anônimo e quem está fora não", async () => {
    expect((await mover(U.caio, thorin, lyra, "gp", 1)).error).toContain("ficha_nao_encontrada");
    expect((await mover(U.fora, thorin, lyra, "gp", 1)).error).toContain("ficha_nao_encontrada");
    expect((await mover(null, thorin, lyra, "gp", 1)).error).toBeDefined();
    expect((await mover(U.mestre, thorin, lyra, "sp", 3)).error).toBeUndefined();
    expect((await ficha(lyra)).currency.sp).toBe(3);
  });
  it("anuncia a capacidade só a quem está autenticado", async () => {
    expect((await rpc(U.ana, "codex_coin_transfer_capability")).rows[0].r).toBe(true);
    expect((await as(null, "select public.codex_coin_transfer_capability()")).error).toBeDefined();
  });
});
