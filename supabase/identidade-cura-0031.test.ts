// Banco local descartável (PGlite): 0031 (visibilidade por campo e cura de outro personagem). Dados FICTÍCIOS; não é o Supabase hospedado.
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
const settings = (extra: object = {}) => ({ imageUrl: null, title: "", name: real, surname: real, race: real, characterClass: real, level: real, description: "Alto e calado", ...extra });
const card = { imageUrl: null, title: "", name: "x", surname: null, race: "x", characterClass: "x", level: "1", description: "" };
const meta = (extra: object = {}) => JSON.stringify({ identidadePublica: { settings: settings(extra), card } });
const pocao = (quantity = 2) => ({ id: "i1", itemId: "potion-of-healing-common", quantity, equipped: false, origin: "acquired" });
async function criar(uid: string, extra: Record<string, unknown> = {}) {
  const d = { id: "p", name: "Thorin", level: 3, publicLabels: { race: "Anão", characterClass: "Guerreiro" }, inventory: [], currentHp: 20, temporaryHp: 0, story: { ocupacao: "Ferreiro", naturalidade: "Porto", residencia: "Torre", historia: "segredo" }, ...extra };
  return (await como(uid, "select * from public.create_guided_character($1,'x',$2::jsonb,false,$3::jsonb)", [cid, meta(), JSON.stringify(d)]))[0].character_id as string;
}
type Draft = { currentHp: number; inventory: { quantity: number }[]; play?: { condicoes?: string[]; morte?: { falhas: number; sucessos: number } } };
const draft = async (id: string) => (await db.query<{ draft: Draft }>("select draft from public.character_sheets where character_id=$1", [id])).rows[0].draft;
const publico = async (id: string) => (await db.query<{ meta: { identidadePublica: { settings: Record<string, unknown>; card: Record<string, unknown> } } }>("select meta from public.notes where id=$1", [id])).rows[0].meta.identidadePublica;
const curar = (uid: string, de: string, alvo: string, cura = 7, op: string = randomUUID()) => rpc(uid, "usar_consumivel_em", de, "i1", cura, alvo, op);

beforeAll(async () => {
  db = new PGlite(); await db.exec(stub);
  for (const f of readdirSync(join(__dirname, "migrations")).filter(f => f.endsWith(".sql")).sort()) await db.exec(ler("migrations", f));
  for (const [n, id] of Object.entries(U)) await db.query("insert into auth.users(id,email) values($1,$2)", [id, `${n}@example.invalid`]);
  await db.exec("insert into private_ficha.itens_livres(item_id) values ('potion-of-healing-common') on conflict do nothing");
  cid = await rpc(U.mestre, "create_campaign", "Mesa", "") as string;
  for (const u of [U.bia, U.caio]) await rpc(u, "join_campaign", await rpc(U.mestre, "create_invite", cid, 10, 7));
}, 120000);

describe("visibilidade por campo", () => {
  it("sem escolha nada muda: descrição pública, origem privada", async () => {
    const p = await publico(await criar(U.bia));
    expect(p.card.description).toBe("Alto e calado");
    expect(p.settings).not.toHaveProperty("visibility");
    expect(JSON.stringify(p)).not.toMatch(/Ferreiro|Porto|Torre|segredo/);
  });
  it("publica só o escolhido e tira da linha pública a descrição escondida", async () => {
    const id = await criar(U.bia);
    await como(U.bia, "select * from public.save_guided_character($1,1,$2::jsonb,'x',$3::jsonb,true)", [id, JSON.stringify({ ...(await draft(id)), _protocolo: 2 }), meta({ visibility: { description: false, occupation: true, residence: true } })]);
    const p = await publico(id);
    expect(p.card).toMatchObject({ occupation: "Ferreiro", residence: "Torre", description: "" });
    expect(p.card).not.toHaveProperty("birthplace");
    expect(JSON.stringify(p)).not.toMatch(/Alto e calado|Porto|segredo/);
  });
  it("formato com chave desconhecida é recusado", async () => {
    await expect(como(U.bia, "select * from public.create_guided_character($1,'x',$2::jsonb,false,'{\"name\":\"y\"}'::jsonb)", [cid, meta({ visibility: { history: true } })])).rejects.toThrow(/identidade_invalida/);
  });
});

describe("curar outro personagem", () => {
  it("consome e cura numa operação, respeita o máximo, não repete e tira a inconsciência sem tirar Caído", async () => {
    const de = await criar(U.bia, { inventory: [pocao()] });
    const alvo = await criar(U.caio, { currentHp: 0, pvMaximo: 5, play: { condicoes: ["Inconsciente", "Caído"], morte: { sucessos: 1, falhas: 2 } } });
    const op = randomUUID();
    await curar(U.bia, de, alvo, 9, op); await curar(U.bia, de, alvo, 9, op);
    expect((await draft(de)).inventory[0].quantity).toBe(1);
    expect(await draft(alvo)).toMatchObject({ currentHp: 5, play: { condicoes: ["Caído"], morte: { sucessos: 0, falhas: 0 } } });
  });
  it("recusa sem consumir: morto, sem máximo, quem não é o dono, rolagem fora da faixa", async () => {
    const de = await criar(U.bia, { inventory: [pocao()] });
    const morto = await criar(U.caio, { currentHp: 0, pvMaximo: 20, play: { morte: { sucessos: 0, falhas: 3 } } });
    const semMaximo = await criar(U.caio), vivo = await criar(U.caio, { currentHp: 1, pvMaximo: 20 });
    await expect(curar(U.bia, de, morto)).rejects.toThrow(/personagem_morto/);
    await expect(curar(U.bia, de, semMaximo)).rejects.toThrow(/maximo_desconhecido/);
    await expect(curar(U.caio, de, vivo)).rejects.toThrow(/ficha_nao_encontrada/);
    await expect(curar(U.dora, de, vivo)).rejects.toThrow(/ficha_nao_encontrada/);
    await expect(curar(U.bia, de, vivo, 99)).rejects.toThrow(/operacao_invalida/);
    expect((await draft(de)).inventory[0].quantity).toBe(2);
    expect((await draft(vivo)).currentHp).toBe(1);
  });
  it("o PV máximo é registrado por quem controla, sem avançar a revisão", async () => {
    const id = await criar(U.caio);
    await expect(rpc(U.bia, "publicar_pv_maximo", id, 30)).rejects.toThrow(/ficha_nao_encontrada/);
    await rpc(U.caio, "publicar_pv_maximo", id, 30);
    const r = (await db.query<{ draft: { pvMaximo: number }; revision: number }>("select draft, revision from public.character_sheets where character_id=$1", [id])).rows[0];
    expect([r.draft.pvMaximo, r.revision]).toEqual([30, 1]);
  });
  it("consumível próprio também não ressuscita", async () => {
    const id = await criar(U.bia, { inventory: [pocao()], currentHp: 0, play: { morte: { sucessos: 0, falhas: 3 } } });
    await expect(rpc(U.bia, "usar_consumivel", id, "i1", 7, 20, randomUUID())).rejects.toThrow(/personagem_morto/);
    expect((await draft(id)).inventory[0].quantity).toBe(2);
  });
});

describe("reversão", () => {
  it("recusa com visibilidade gravada e volta quando não há", async () => {
    await expect(db.exec(ler("rollback", "0031_identidade_e_cura_down.sql"))).rejects.toThrow(/rollback_0031/);
    await db.exec("rollback");
    await db.exec("alter table public.notes disable trigger user; update public.notes set meta = meta #- '{identidadePublica,settings,visibility}'; alter table public.notes enable trigger user;");
    await db.exec(ler("rollback", "0031_identidade_e_cura_down.sql"));
    expect((await db.query<{ f: string | null }>("select to_regprocedure('public.usar_consumivel_em(uuid,text,integer,uuid,uuid)')::text as f")).rows[0].f).toBeNull();
  });
});
