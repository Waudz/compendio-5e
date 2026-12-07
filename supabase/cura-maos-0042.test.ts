// Banco local descartável (PGlite): 0042 (Cura pelas Mãos). Dados FICTÍCIOS; não é o Supabase hospedado.
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { storageStub } from "./stub-storage";

const U = { mestre: "00000000-0000-0000-0000-00000000000a", bia: "00000000-0000-0000-0000-00000000000b", caio: "00000000-0000-0000-0000-00000000000c", dora: "00000000-0000-0000-0000-00000000000d" };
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
let db: PGlite, cid: string;
async function como(uid: string, q: string, params: unknown[] = []) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false);`);
  try { return (await db.query<Record<string, unknown>>(q, params)).rows; } finally { await db.exec("reset role"); }
}
const rpc = async (uid: string, fn: string, ...a: unknown[]) => (await como(uid, `select public.${fn}(${a.map((_, i) => `$${i + 1}`).join(",")}) as r`, a))[0].r;
const real = { mode: "real" };
const meta = JSON.stringify({ identidadePublica: {
  settings: { imageUrl: null, title: "", name: real, surname: real, race: real, characterClass: real, level: real, description: "" },
  card: { imageUrl: null, title: "", name: "x", surname: null, race: "x", characterClass: "x", level: "1", description: "" } } });
async function criar(uid: string, extra: Record<string, unknown> = {}) {
  const d = { id: "p", name: "Thorin", level: 3, publicLabels: { race: "Anão", characterClass: "Guerreiro" }, inventory: [], currentHp: 20, temporaryHp: 0, ...extra };
  return (await como(uid, "select * from public.create_guided_character($1,'x',$2::jsonb,false,$3::jsonb)", [cid, meta, JSON.stringify(d)]))[0].character_id as string;
}
type Draft = { currentHp: number; spentResources?: Record<string, number>; play?: { condicoes?: string[]; morte?: { falhas: number; sucessos: number } } };
const draft = async (id: string) => (await db.query<{ draft: Draft }>("select draft from public.character_sheets where character_id=$1", [id])).rows[0].draft;
const maos = (uid: string, de: string, alvo: string, pontos: number, modo = "curar", op: string = randomUUID()) => rpc(uid, "curar_com_maos", de, alvo, pontos, modo, op);
const paladino = (extra: Record<string, unknown> = {}) => criar(U.bia, { classId: "paladin", level: 2, spentResources: { outro: 1 }, ...extra });

beforeAll(async () => {
  db = new PGlite(); await db.exec(stub);
  for (const f of readdirSync(join(__dirname, "migrations")).filter(f => f.endsWith(".sql")).sort()) await db.exec(ler("migrations", f));
  for (const [n, id] of Object.entries(U)) await db.query("insert into auth.users(id,email) values($1,$2)", [id, `${n}@example.invalid`]);
  cid = await rpc(U.mestre, "create_campaign", "Mesa", "") as string;
  for (const u of [U.bia, U.caio]) await rpc(u, "join_campaign", await rpc(U.mestre, "create_invite", cid, 10, 7));
}, 120000);

describe("curar_com_maos", () => {
  it("gasta a reserva e cura o alvo na mesma operação, até o máximo, sem repetir", async () => {
    const de = await paladino(), alvo = await criar(U.caio, { currentHp: 0, pvMaximo: 4, play: { condicoes: ["Inconsciente"], morte: { sucessos: 1, falhas: 1 } } });
    const op = randomUUID();
    await maos(U.bia, de, alvo, 6, "curar", op); await maos(U.bia, de, alvo, 6, "curar", op);
    expect((await draft(de)).spentResources).toEqual({ outro: 1, "lay-on-hands": 6 });
    expect(await draft(alvo)).toMatchObject({ currentHp: 4, play: { condicoes: [], morte: { sucessos: 0, falhas: 0 } } });
  });
  it("cura o próprio paladino e neutraliza sem mudar os PV", async () => {
    const de = await paladino({ currentHp: 3, pvMaximo: 20 });
    await maos(U.bia, de, de, 4);
    await maos(U.bia, de, de, 5, "neutralizar");
    expect(await draft(de)).toMatchObject({ currentHp: 7, spentResources: { "lay-on-hands": 9 } });
  });
  it("recusa sem gastar: reserva, quem não controla, não paladino, morto e custo errado", async () => {
    const de = await paladino(), vivo = await criar(U.caio, { currentHp: 1, pvMaximo: 20 }), guerreiro = await criar(U.bia, { classId: "fighter" });
    const morto = await criar(U.caio, { currentHp: 0, pvMaximo: 20, play: { morte: { sucessos: 0, falhas: 3 } } });
    await expect(maos(U.bia, de, vivo, 11)).rejects.toThrow(/reserva_insuficiente/);
    await expect(maos(U.caio, de, vivo, 1)).rejects.toThrow(/ficha_nao_encontrada/);
    await expect(maos(U.dora, de, vivo, 1)).rejects.toThrow(/ficha_nao_encontrada/);
    await expect(maos(U.bia, guerreiro, vivo, 1)).rejects.toThrow(/reserva_insuficiente/);
    await expect(maos(U.bia, de, morto, 1)).rejects.toThrow(/personagem_morto/);
    await expect(maos(U.bia, de, vivo, 3, "neutralizar")).rejects.toThrow(/operacao_invalida/);
    expect((await draft(de)).spentResources).toEqual({ outro: 1 });
    expect((await draft(vivo)).currentHp).toBe(1);
  });
  it("a reversão remove só a função", async () => {
    await db.exec(ler("rollback", "0042_cura_pelas_maos_down.sql"));
    expect((await db.query<{ f: string | null }>("select to_regprocedure('public.curar_com_maos(uuid,uuid,integer,text,uuid)')::text as f")).rows[0].f).toBeNull();
  });
});
