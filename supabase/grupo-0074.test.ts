// Migração 0074 (inventário do grupo) em PostgreSQL em memória (PGlite). Dados FICTÍCIOS; não é o Supabase hospedado.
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
let db: PGlite, C: string, elythelis: string, borin: string, cavalo: string;
async function as(uid: string | null, q: string, params: unknown[] = []): Promise<R> {
  await db.exec(`set role ${uid ? "authenticated" : "anon"}; select set_config('request.jwt.claim.sub', '${uid ?? ""}', false);`);
  try { return { rows: (await db.query<Record<string, unknown>>(q, params)).rows }; }
  catch (e) { return { rows: [], error: (e as Error).message }; }
  finally { await db.exec("reset role"); }
}
const rpc = (uid: string | null, fn: string, ...a: unknown[]) => as(uid, `select public.${fn}(${a.map((_, i) => `$${i + 1}`).join(",")}) as r`, a);
const real = { mode: "real" };
const meta = { identidadePublica: { settings: { imageUrl: null, title: "", name: real, surname: real, race: real, characterClass: real, level: real, description: "" }, card: { imageUrl: null, title: "", name: "x", surname: null, race: "x", characterClass: "x", level: "1", description: "" } } };
type Item = { id: string; itemId: string; quantity: number; equipped?: boolean; customName?: string };
type Grupo = { id: string; items: Item[]; coins: Record<string, number>; version: number; mounts: { id: string; title: string }[]; personagens: { id: string; nome: string; items: Item[]; coins: Record<string, number> }[] };
const grupo = async (uid: string) => { const r = await rpc(uid, "codex_grupo", C); if (r.error) throw new Error(r.error); return r.rows[0].r as Grupo; };
const titular = async (id: string) => (await rpc(U.mestre, "codex_holder", C, id)).rows[0].r as { items: Item[]; coins: Record<string, number> };
const mover = (uid: string, personagem: string, pegar: boolean, linhas: unknown[], moedas: unknown, op: string = randomUUID()) =>
  as(uid, "select public.codex_grupo_mover($1, $2, $3, $4::jsonb, $5::jsonb, $6::uuid) as r", [C, personagem, pegar, JSON.stringify(linhas), moedas === null ? null : JSON.stringify(moedas), op]);
async function criar(uid: string, name: string, currency: Record<string, number>) {
  const draft = { id: "p", name, level: 3, publicLabels: { race: "Elfa", characterClass: "Ladina" }, inventory: [], currentHp: 20, temporaryHp: 0, currency };
  const r = await as(uid, "select * from public.create_guided_character($1, 'x', $2::jsonb, false, $3::jsonb)", [C, JSON.stringify(meta), JSON.stringify(draft)]);
  if (r.error) throw new Error(r.error);
  return r.rows[0].character_id as string;
}

beforeAll(async () => {
  db = new PGlite(); await db.exec(stub);
  for (const f of readdirSync(dir).filter(f => f.endsWith(".sql")).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  for (const [n, id] of Object.entries(U)) await db.query("insert into auth.users (id, email) values ($1, $2)", [id, `${n}@exemplo.com`]);
  C = (await rpc(U.mestre, "create_campaign", "Mesa", "")).rows[0].r as string;
  const codigo = (await rpc(U.mestre, "create_invite", C, 10, 7)).rows[0].r as string;
  for (const u of [U.ana, U.caio]) await rpc(u, "join_campaign", codigo);
  elythelis = await criar(U.ana, "Elythelis", { gp: 25, sp: 7 });
  borin = await criar(U.caio, "Borin", { gp: 3 });
  for (const [def, q] of [["potion-of-healing", 5], ["rope-hempen-50-feet", 1]] as const) {
    const g = await rpc(U.mestre, "codex_grant_item", C, elythelis, def, q, null, randomUUID()); if (g.error) throw new Error(g.error);
  }
  cavalo = (await rpc(U.mestre, "codex_save", C, null, 0, JSON.stringify({ category: "npc", systemId: "dnd5e-2014", title: "Cavalo de montaria", description: [], fields: {}, sheet: [] }))).rows[0].r as string;
}, 120_000);

describe("inventário do grupo (0074)", () => {
  it("todo membro lê (e o primeiro cria) o mesmo inventário; estranho e anônimo não", async () => {
    const a = await grupo(U.ana), m = await grupo(U.mestre);
    expect(a.id).toBe(m.id); expect(a.items).toEqual([]);
    expect(a.personagens.map(p => p.nome)).toEqual(["Elythelis"]);           // só a própria ficha
    expect(m.personagens.map(p => p.nome).sort()).toEqual(["Borin", "Elythelis"]);
    expect((await rpc(U.fora, "codex_grupo", C)).error).toMatch(/sem_permissao/);
    expect((await rpc(null, "codex_grupo", C)).error).toBeTruthy();
    // a tabela continua só do mestre
    expect((await as(U.ana, "select id from public.codex_storages")).rows).toEqual([]);
  });

  it("jogador guarda do próprio personagem e outro jogador pega; repetir não move de novo", async () => {
    const pocao = (await titular(elythelis)).items.find(i => i.itemId === "potion-of-healing")!;
    const op = randomUUID();
    expect((await mover(U.ana, elythelis, false, [{ item: pocao.id, quantity: 3 }], { gp: 10 }, op)).error).toBeUndefined();
    expect((await mover(U.ana, elythelis, false, [{ item: pocao.id, quantity: 3 }], { gp: 10 }, op)).error).toBeUndefined();
    let g = await grupo(U.caio);
    expect(g.items).toHaveLength(1); expect(g.items[0]).toMatchObject({ itemId: "potion-of-healing", quantity: 3, equipped: false });
    expect(g.coins.gp).toBe(10);
    const ficha = await titular(elythelis);
    expect(ficha.items.find(i => i.itemId === "potion-of-healing")!.quantity).toBe(2); expect(ficha.coins.gp).toBe(15);
    expect((await mover(U.caio, borin, true, [{ item: g.items[0].id, quantity: 3 }], { gp: 4 })).error).toBeUndefined();
    g = await grupo(U.caio);
    expect(g.items).toEqual([]); expect(g.coins.gp).toBe(6);
    const b = await titular(borin);
    expect(b.items.find(i => i.itemId === "potion-of-healing")!.quantity).toBe(3); expect(b.coins.gp).toBe(7);
  });

  it("ninguém move o personagem de outro jogador, nem tira mais do que há", async () => {
    const corda = (await titular(elythelis)).items.find(i => i.itemId === "rope-hempen-50-feet")!;
    expect((await mover(U.caio, elythelis, false, [{ item: corda.id, quantity: 1 }], null)).error).toMatch(/personagem_indisponivel/);
    expect((await mover(U.fora, elythelis, false, [{ item: corda.id, quantity: 1 }], null)).error).toMatch(/sem_permissao/);
    expect((await mover(U.ana, elythelis, false, [{ item: corda.id, quantity: 2 }], null)).error).toMatch(/quantidade_insuficiente/);
    expect((await mover(U.ana, elythelis, true, [], { gp: 999 })).error).toMatch(/moedas_insuficientes/);
    // o mestre move qualquer personagem
    expect((await mover(U.mestre, elythelis, false, [{ item: corda.id, quantity: 1 }], null)).error).toBeUndefined();
    expect((await grupo(U.ana)).items.map(i => i.itemId)).toEqual(["rope-hempen-50-feet"]);
  });

  it("qualquer membro consome e gasta do grupo, uma vez por operação", async () => {
    const g = await grupo(U.ana), op = randomUUID();
    expect((await rpc(U.caio, "codex_grupo_consumir", C, g.items[0].id, 1, JSON.stringify({ gp: 2 }), op)).error).toBeUndefined();
    expect((await rpc(U.caio, "codex_grupo_consumir", C, g.items[0].id, 1, JSON.stringify({ gp: 2 }), op)).error).toBeUndefined();
    const depois = await grupo(U.ana);
    expect(depois.items).toEqual([]); expect(depois.coins.gp).toBe(4);
    expect((await rpc(U.caio, "codex_grupo_consumir", C, null, null, JSON.stringify({ gp: 5 }), randomUUID())).error).toMatch(/moedas_insuficientes/);
    expect((await rpc(U.fora, "codex_grupo_consumir", C, null, null, JSON.stringify({ gp: 1 }), randomUUID())).error).toMatch(/sem_permissao/);
  });

  it("montarias: só o mestre define; todos veem o nome", async () => {
    expect((await rpc(U.ana, "codex_grupo_montarias", C, [cavalo])).error).toBeTruthy();
    expect((await rpc(U.mestre, "codex_grupo_montarias", C, [cavalo, cavalo])).error).toMatch(/operacao_invalida/);
    expect((await rpc(U.mestre, "codex_grupo_montarias", C, [randomUUID()])).error).toMatch(/operacao_invalida/);
    expect((await rpc(U.mestre, "codex_grupo_montarias", C, [cavalo])).error).toBeUndefined();
    expect((await grupo(U.ana)).mounts).toEqual([{ id: cavalo, title: "Cavalo de montaria" }]);
  });

  it("o inventário do grupo não muda de tipo, não ganha dono e não é excluído", async () => {
    const g = await grupo(U.mestre);
    expect((await rpc(U.mestre, "codex_storage_save", C, g.id, null, "Baú", "deposito", null)).error).toMatch(/inventario_do_grupo_fixo/);
    expect((await rpc(U.mestre, "codex_storage_save", C, g.id, cavalo, "Inventário do grupo", "grupo", null)).error).toBeUndefined();   // só renomeia
    expect((await rpc(U.mestre, "codex_storage_link", C, g.id, cavalo, null)).error).toBeTruthy();
    expect((await rpc(U.mestre, "codex_storage_remove", C, g.id)).error).toBeTruthy();
    expect((await rpc(U.mestre, "codex_storage_save", C, null, null, "Outro grupo", "grupo", null)).error).toBeTruthy();   // um por campanha
  });

  it("o rollback recusa enquanto o grupo tiver conteúdo", async () => {
    const down = readFileSync(join(__dirname, "rollback", "0074_inventario_do_grupo_down.sql"), "utf8");
    await expect(db.exec(down)).rejects.toThrow(/inventario_do_grupo_com_conteudo/);
    await db.exec("rollback");
    // vazio, reverte e volta a aplicar
    await db.exec("update public.codex_storages set items = '[]', coins = '{}', mounts = '[]' where kind = 'grupo'");
    await db.exec(down);
    expect((await db.query("select count(*)::int as n from public.codex_storages where kind = 'grupo'")).rows[0]).toEqual({ n: 0 });
    await db.exec(readFileSync(join(dir, "0074_inventario_do_grupo.sql"), "utf8"));
    expect((await grupo(U.ana)).items).toEqual([]);
  });
});
