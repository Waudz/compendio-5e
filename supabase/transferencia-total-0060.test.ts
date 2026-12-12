// Migração 0060 (PROPOSTA) em PostgreSQL em memória (PGlite). Dados FICTÍCIOS; não é o Supabase hospedado.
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
let db: PGlite, C: string, elythelis: string, bau: string, aldric: string;
async function as(uid: string | null, q: string, params: unknown[] = []): Promise<R> {
  await db.exec(`set role ${uid ? "authenticated" : "anon"}; select set_config('request.jwt.claim.sub', '${uid ?? ""}', false);`);
  try { return { rows: (await db.query<Record<string, unknown>>(q, params)).rows }; }
  catch (e) { return { rows: [], error: (e as Error).message }; }
  finally { await db.exec("reset role"); }
}
const rpc = (uid: string, fn: string, ...a: unknown[]) => as(uid, `select public.${fn}(${a.map((_, i) => `$${i + 1}`).join(",")}) as r`, a);
const real = { mode: "real" };
const meta = { identidadePublica: { settings: { imageUrl: null, title: "", name: real, surname: real, race: real, characterClass: real, level: real, description: "" }, card: { imageUrl: null, title: "", name: "x", surname: null, race: "x", characterClass: "x", level: "1", description: "" } } };

const rico = [
  { id: "i-espada", itemId: "longsword", quantity: 1, equipped: true, origin: "starting", customName: "Lâmina de Elythelis", sintonia: true, raridade: "rare", efeitos: "Brilha ao luar", imageId: "11111111-1111-4111-8111-111111111111" },
  { id: "i-pocao", itemId: "potion-of-healing", quantity: 5, equipped: false, origin: "acquired" },
  { id: "i-adaga", itemId: "dagger", quantity: 3, equipped: true, origin: "starting" },
];
async function criar(uid: string, name: string, currency: Record<string, number>, inventory: unknown[]) {
  const draft = { id: "p", name, level: 3, publicLabels: { race: "Elfa", characterClass: "Ladina" }, inventory, currentHp: 20, temporaryHp: 0, currency };
  const r = await as(uid, "select * from public.create_guided_character($1, 'x', $2::jsonb, false, $3::jsonb)", [C, JSON.stringify(meta), JSON.stringify(draft)]);
  if (r.error) throw new Error(r.error);
  return r.rows[0].character_id as string;
}
type Item = { id: string; itemId: string; quantity: number; equipped?: boolean; customName?: string; imageId?: string; sintonia?: boolean; raridade?: string; efeitos?: string };
const titular = async (id: string) => (await rpc(U.mestre, "codex_holder", C, id)).rows[0].r as { items: Item[]; coins: Record<string, number> };
const tudo = (uid: string | null, de: string, para: string, linhas: unknown[], moedas: unknown, op: string = randomUUID()) =>
  as(uid, "select public.codex_transfer_all($1, $2, $3, $4::jsonb, $5::jsonb, $6::uuid) as r", [C, de, para, JSON.stringify(linhas), moedas === null ? null : JSON.stringify(moedas), op]);

beforeAll(async () => {
  db = new PGlite(); await db.exec(stub);
  for (const f of readdirSync(dir).filter(f => f.endsWith(".sql")).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  for (const [n, id] of Object.entries(U)) await db.query("insert into auth.users (id, email) values ($1, $2)", [id, `${n}@exemplo.com`]);
  C = (await rpc(U.mestre, "create_campaign", "Mesa", "")).rows[0].r as string;
  const codigo = (await rpc(U.mestre, "create_invite", C, 10, 7)).rows[0].r as string;
  for (const u of [U.ana, U.caio]) await rpc(u, "join_campaign", codigo);
  elythelis = await criar(U.ana, "Elythelis", { gp: 25, sp: 7 }, []);
  // pertences entregues pelo mestre (pela função de entrega: a ficha só aceita itens que entram por ela); a dona equipa depois
  for (const [def, q] of [["longsword", 1], ["potion-of-healing", 5], ["dagger", 3]] as const) {
    const g = await rpc(U.mestre, "codex_grant_item", C, elythelis, def, q, null, randomUUID()); if (g.error) throw new Error(g.error);
  }
  const lida = (await db.query<{ draft: { inventory: Record<string, unknown>[] }; revision: number }>("select draft, revision from public.character_sheets where character_id = $1", [elythelis])).rows[0];
  const equipado = lida.draft.inventory.map(i => ({ ...i, equipped: i.itemId !== "potion-of-healing" }));
  const salvo = await as(U.ana, "select * from public.save_guided_character($1, $2, $3::jsonb)", [elythelis, lida.revision, JSON.stringify({ ...lida.draft, inventory: equipado })]);
  if (salvo.error) throw new Error(salvo.error);
  const prisao = (await rpc(U.mestre, "codex_save", C, null, 0, JSON.stringify({ category: "location", systemId: "dnd5e-2014", title: "Prisão de Daggerford", description: [], fields: { type: "Masmorra" }, sheet: [] }))).rows[0].r as string;
  bau = (await rpc(U.mestre, "codex_storage_save", C, null, null, "Baú da Prisão", "deposito", prisao)).rows[0].r as string;
  aldric = (await rpc(U.mestre, "codex_save", C, null, 0, JSON.stringify({ category: "npc", systemId: "dnd5e-2014", title: "Aldric", description: [], fields: {}, sheet: [] }))).rows[0].r as string;
}, 120_000);

describe("transferência total do mestre (0060)", () => {
  it("confisca tudo para o baú: itens preservados, desequipados, com as moedas, e repetir não duplica", async () => {
    const antes = await titular(elythelis);
    expect(antes.items).toHaveLength(3); expect(antes.items.filter(i => i.equipped)).toHaveLength(2);   // espada e adaga equipadas
    const op = randomUUID();
    const linhas = antes.items.map(i => ({ item: i.id, quantity: i.quantity }));
    expect((await tudo(U.mestre, elythelis, bau, linhas, { gp: 25, sp: 7 }, op)).error).toBeUndefined();
    expect((await tudo(U.mestre, elythelis, bau, linhas, { gp: 25, sp: 7 }, op)).error).toBeUndefined();   // resposta perdida
    const ficha = await titular(elythelis), bauDepois = await titular(bau);
    expect(ficha.items).toEqual([]); expect(Object.values(ficha.coins).reduce((a, b) => a + b, 0)).toBe(0);
    const espada = bauDepois.items.find(i => i.itemId === "longsword")!;
    expect(espada).toMatchObject({ quantity: 1, equipped: false });
    expect(bauDepois.items.find(i => i.itemId === "potion-of-healing")!.quantity).toBe(5);
    expect(bauDepois.items.find(i => i.itemId === "dagger")).toMatchObject({ quantity: 3, equipped: false });
    expect(bauDepois.items).toHaveLength(3); expect(bauDepois.coins).toMatchObject({ gp: 25, sp: 7 });
  });
  it("devolve do baú para a aventureira (o mesmo caminho serve para o NPC) sem criar nem perder nada", async () => {
    const noBau = await titular(bau);
    expect((await tudo(U.mestre, bau, elythelis, noBau.items.map(i => ({ item: i.id, quantity: i.quantity })), { gp: 25, sp: 7 })).error).toBeUndefined();
    const ficha = await titular(elythelis);
    expect(ficha.items.map(i => [i.itemId, i.quantity]).sort()).toEqual([["dagger", 3], ["longsword", 1], ["potion-of-healing", 5]]);
    expect(ficha.coins).toMatchObject({ gp: 25, sp: 7 }); expect((await titular(bau)).items).toEqual([]);
    expect((await tudo(U.mestre, elythelis, aldric, [{ item: ficha.items[1].id, quantity: 2 }], null)).error).toBeUndefined();   // para NPC sem ficha
    expect((await titular(aldric)).items.reduce((n, i) => n + i.quantity, 0)).toBe(2);
  });
  it("parte da pilha, moedas parciais; saldo ou estoque insuficiente desfaz tudo", async () => {
    const f = await titular(elythelis), pocao = f.items.find(i => i.itemId === "potion-of-healing");
    const antes = [await titular(elythelis), await titular(bau)];
    expect((await tudo(U.mestre, elythelis, bau, [{ item: pocao ? pocao.id : "x", quantity: 99 }], { gp: 1 })).error).toContain("quantidade_insuficiente");
    expect((await tudo(U.mestre, elythelis, bau, [], { gp: 9999 })).error).toContain("moedas_insuficientes");
    expect((await tudo(U.mestre, elythelis, bau, [{ item: pocao!.id, quantity: 1 }], { gp: 9999 })).error).toContain("moedas_insuficientes");   // o item da linha também volta
    expect([await titular(elythelis), await titular(bau)]).toEqual(antes);
    expect((await tudo(U.mestre, elythelis, bau, [{ item: pocao!.id, quantity: 2 }], { gp: 5 })).error).toBeUndefined();
    expect((await titular(bau)).items[0]).toMatchObject({ itemId: "potion-of-healing", quantity: 2 }); expect((await titular(bau)).coins.gp).toBe(5);
  });
  it("só o mestre opera, também no banco: jogador dono, outro jogador, estranho e anônimo são recusados; entradas inválidas também", async () => {
    const f = await titular(elythelis), antes = [f, await titular(bau)];
    for (const quem of [U.ana, U.caio, U.fora, null]) expect((await tudo(quem, elythelis, bau, [{ item: f.items[0].id, quantity: 1 }], { gp: 1 })).error).toBeDefined();
    expect((await tudo(U.ana, bau, elythelis, [{ item: "qualquer", quantity: 1 }], null)).error).toContain("sem_permissao");   // jogador não saca do recipiente
    expect((await tudo(U.mestre, elythelis, elythelis, [], { gp: 1 })).error).toContain("operacao_invalida");
    expect((await tudo(U.mestre, elythelis, bau, [], { gp: 0 })).error).toContain("operacao_invalida");
    expect((await tudo(U.mestre, elythelis, bau, [], { xx: 1 })).error).toContain("operacao_invalida");
    expect((await tudo(U.mestre, elythelis, bau, [{ item: f.items[0].id, quantity: 1 }, { item: f.items[0].id, quantity: 1 }], null)).error).toContain("operacao_invalida");
    expect([await titular(elythelis), await titular(bau)]).toEqual(antes);
  });
  it("a transferência entre aventureiros do jogador continua sem alcançar NPC ou recipiente", async () => {
    const f = await titular(elythelis);
    expect((await as(U.ana, "select public.transferir_item($1, $2, $3, 1, $4::uuid) as r", [elythelis, bau, f.items[0].id, randomUUID()])).error).toBeDefined();
    expect((await as(U.ana, "select public.codex_coin_transfer($1, $2, 'gp', 1, $3::uuid) as r", [elythelis, bau, randomUUID()])).error).toBeDefined();
  });
});
