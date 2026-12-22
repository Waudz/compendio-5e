// Migração 0103 (receitas) em PostgreSQL em memória (PGlite). Dados FICTÍCIOS; não é o Supabase hospedado.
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
let db: PGlite, C: string;
async function as(uid: string | null, q: string, params: unknown[] = []): Promise<R> {
  await db.exec(`set role ${uid ? "authenticated" : "anon"}; select set_config('request.jwt.claim.sub', '${uid ?? ""}', false);`);
  try { return { rows: (await db.query<Record<string, unknown>>(q, params)).rows }; }
  catch (e) { return { rows: [], error: (e as Error).message }; }
  finally { await db.exec("reset role"); }
}
const rpc = (uid: string, fn: string, ...a: unknown[]) => as(uid, `select public.${fn}(${a.map((_, i) => `$${i + 1}`).join(",")}) as r`, a);
const real = { mode: "real" };
const meta = { identidadePublica: { settings: { imageUrl: null, title: "", name: real, surname: real, race: real, characterClass: real, level: real, description: "" }, card: { imageUrl: null, title: "", name: "x", surname: null, race: "x", characterClass: "x", level: "1", description: "" } } };

async function criar(uid: string, name: string, currency: Record<string, number>, inventory: unknown[]) {
  const draft = { id: "p", name, level: 3, publicLabels: { race: "Elfa", characterClass: "Ladina" }, inventory, currentHp: 20, temporaryHp: 0, currency };
  const r = await as(uid, "select * from public.create_guided_character($1, 'x', $2::jsonb, false, $3::jsonb)", [C, JSON.stringify(meta), JSON.stringify(draft)]);
  if (r.error) throw new Error(r.error);
  return r.rows[0].character_id as string;
}
type Item = { id: string; itemId: string; quantity: number; equipped?: boolean; customName?: string; imageId?: string; sintonia?: boolean; raridade?: string; efeitos?: string };
const titular = async (id: string) => (await rpc(U.mestre, "codex_holder", C, id)).rows[0].r as { items: Item[]; coins: Record<string, number> };


const craft = (uid: string | null, personagem: string, ing: unknown[], produto: unknown, op: string = randomUUID()) =>
  as(uid, "select public.codex_craft($1, $2, $3::jsonb, $4::jsonb, $5::uuid) as r", [C, personagem, JSON.stringify(ing), JSON.stringify(produto), op]);
let ana: string, caio: string;

beforeAll(async () => {
  db = new PGlite(); await db.exec(stub);
  for (const f of readdirSync(dir).filter(f => f.endsWith(".sql")).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  for (const [n, id] of Object.entries(U)) await db.query("insert into auth.users (id, email) values ($1, $2)", [id, `${n}@exemplo.com`]);
  C = (await rpc(U.mestre, "create_campaign", "Mesa", "")).rows[0].r as string;
  const codigo = (await rpc(U.mestre, "create_invite", C, 10, 7)).rows[0].r as string;
  for (const u of [U.ana, U.caio]) await rpc(u, "join_campaign", codigo);
  ana = await criar(U.ana, "Elythelis", {}, []);
  const dar = async (definition: string, quantity: number) => { const r = await as(U.mestre, "select public.codex_grant_batch($1, $2::jsonb, '[]'::jsonb, $3::uuid)", [C, JSON.stringify([{ character: ana, definition, quantity, mask: null }]), randomUUID()]); if (r.error) throw new Error(r.error); };
  await dar("rope-hempen", 1); await dar("torch", 3); await dar("dagger", 1);
  // duas linhas de corda, uma equipada (adaga): ajuste direto no banco de teste
  await db.query("update public.character_sheets set draft = jsonb_set(jsonb_set(draft, '{inventory}', (select jsonb_agg(case when e->>'itemId'='dagger' then e || '{\"equipped\":true}' else e end) from jsonb_array_elements(draft->'inventory') e) || '[{\"id\":\"a2\",\"itemId\":\"rope-hempen\",\"quantity\":2,\"equipped\":false}]'::jsonb), '{play}', coalesce(draft->'play','{}')) where character_id = $1", [ana]);
  caio = await criar(U.caio, "Brom", {}, []);
}, 120_000);

describe("receitas (0103)", () => {
  it("só o mestre lê e grava as receitas; jogador não vê nada", async () => {
    const estado = JSON.stringify({ receitas: { r1: { nome: "Tocha dupla" } } });
    expect((await as(U.mestre, "insert into public.campaign_recipes (campaign_id, state, version) values ($1, $2::jsonb, 1)", [C, estado])).error).toBeUndefined();
    expect((await as(U.ana, "insert into public.campaign_recipes (campaign_id, state, version) values ($1, $2::jsonb, 1)", [C, estado])).error).toBeTruthy();
    expect((await as(U.mestre, "select state from public.campaign_recipes where campaign_id = $1", [C])).rows).toHaveLength(1);
    expect((await as(U.ana, "select state from public.campaign_recipes where campaign_id = $1", [C])).rows).toHaveLength(0);
    expect((await as(U.mestre, "update public.campaign_recipes set state = $2::jsonb, version = 5 where campaign_id = $1", [C, estado])).error).toMatch(/receitas_versao_invalida/);
  });
  it("fabricar gasta os ingredientes (somando linhas) e entrega o produto; repetir a mesma operação não faz nada", async () => {
    const op = randomUUID(), ing = [{ itemId: "rope-hempen", quantity: 3 }, { itemId: "torch", quantity: 1 }];
    expect((await craft(U.mestre, ana, ing, { definition: "lantern-hooded", quantity: 1 }, op)).error).toBeUndefined();
    let itens = (await titular(ana)).items;
    expect(itens.filter(i => i.itemId === "rope-hempen")).toHaveLength(0);
    expect(itens.find(i => i.itemId === "torch")?.quantity).toBe(2);
    expect(itens.find(i => i.itemId === "lantern-hooded")?.quantity).toBe(1);
    expect(itens.find(i => i.itemId === "dagger")?.equipped).toBe(true);   // o que não é da receita fica como estava
    expect((await craft(U.mestre, ana, ing, { definition: "lantern-hooded", quantity: 1 }, op)).error).toBeUndefined();
    itens = (await titular(ana)).items;
    expect(itens.find(i => i.itemId === "torch")?.quantity).toBe(2);
    expect(itens.find(i => i.itemId === "lantern-hooded")?.quantity).toBe(1);
  });
  it("ingrediente faltando ou equipado: nada muda", async () => {
    const antes = JSON.stringify((await titular(ana)).items);
    expect((await craft(U.mestre, ana, [{ itemId: "torch", quantity: 9 }], { definition: "lantern-hooded", quantity: 1 })).error).toMatch(/ingredientes_insuficientes/);
    expect((await craft(U.mestre, ana, [{ itemId: "dagger", quantity: 1 }], { definition: "lantern-hooded", quantity: 1 })).error).toMatch(/ingredientes_insuficientes/);
    expect((await craft(U.mestre, ana, [{ itemId: "torch", quantity: 1 }, { itemId: "rope-hempen", quantity: 1 }], { definition: "lantern-hooded", quantity: 1 })).error).toMatch(/ingredientes_insuficientes/);
    expect(JSON.stringify((await titular(ana)).items)).toBe(antes);
  });
  it("jogador não fabrica, destino de outra campanha e pedidos malformados são recusados", async () => {
    expect((await craft(U.ana, ana, [{ itemId: "torch", quantity: 1 }], { definition: "lantern-hooded", quantity: 1 })).error).toMatch(/sem_permissao/);
    expect((await craft(null, ana, [{ itemId: "torch", quantity: 1 }], { definition: "lantern-hooded", quantity: 1 })).error).toBeTruthy();
    expect((await craft(U.mestre, randomUUID(), [{ itemId: "torch", quantity: 1 }], { definition: "lantern-hooded", quantity: 1 })).error).toMatch(/destino_invalido/);
    expect((await craft(U.mestre, ana, [], { definition: "lantern-hooded", quantity: 1 })).error).toMatch(/operacao_invalida/);
    expect((await craft(U.mestre, ana, [{ itemId: "torch", quantity: 0 }], { definition: "lantern-hooded", quantity: 1 })).error).toMatch(/operacao_invalida/);
    expect((await craft(U.mestre, ana, [{ itemId: "torch", quantity: 1 }, { itemId: "torch", quantity: 1 }], { definition: "lantern-hooded", quantity: 1 })).error).toMatch(/operacao_invalida/);
    expect((await craft(U.mestre, ana, [{ itemId: "torch", quantity: 1 }], { definition: "unid-x", quantity: 1 })).error).toMatch(/operacao_invalida/);
    expect((await craft(U.mestre, caio, [{ itemId: "torch", quantity: 1 }], { definition: "lantern-hooded", quantity: 1 })).error).toMatch(/ingredientes_insuficientes/);
  });
});
