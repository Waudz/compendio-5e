// Migração 0104 (procura de itens) em PostgreSQL em memória (PGlite). Dados FICTÍCIOS; não é o Supabase hospedado.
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


let caio: string, ana: string, loja: string, bau: string, npc: string, local: string, lixo: string, ilim: string;
const procurar = (uid: string | null, item: string) => as(uid, "select public.codex_item_search($1, $2) as r", [C, item]);

beforeAll(async () => {
  db = new PGlite(); await db.exec(stub);
  for (const f of readdirSync(dir).filter(f => f.endsWith(".sql")).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  for (const [n, id] of Object.entries(U)) await db.query("insert into auth.users (id, email) values ($1, $2)", [id, `${n}@exemplo.com`]);
  C = (await rpc(U.mestre, "create_campaign", "Mesa", "")).rows[0].r as string;
  const codigo = (await rpc(U.mestre, "create_invite", C, 10, 7)).rows[0].r as string;
  for (const u of [U.ana, U.caio]) await rpc(u, "join_campaign", codigo);
  ana = await criar(U.ana, "Elythelis", {}, []);
  await as(U.mestre, "select public.codex_grant_batch($1, $2::jsonb, '[]'::jsonb, $3::uuid)", [C, JSON.stringify([{ character: ana, definition: "torch", quantity: 4, mask: null }]), randomUUID()]);
  caio = await criar(U.caio, "Brom", {}, []);
  await as(U.mestre, "select public.codex_grant_batch($1, $2::jsonb, '[]'::jsonb, $3::uuid)", [C, JSON.stringify([{ character: caio, definition: "torch", quantity: 6, mask: null }]), randomUUID()]);
  // a lixeira de personagem guiado é recusada pela interface; aqui o estado é plantado direto para provar que a procura o ignora
  await db.exec("alter table public.notes disable trigger user");
  await db.query("update public.notes set deleted_at = now(), deleted_batch = gen_random_uuid() where id = $1", [caio]);
  await db.exec("alter table public.notes enable trigger user");
  const nota = async (titulo: string, tipo = "location") => (await db.query<{ id: string }>("insert into public.notes (campaign_id, owner_id, kind, title, visibility) values ($1, $2, $3, $4, 'campaign') returning id", [C, U.mestre, tipo, titulo])).rows[0].id;
  local = await nota("Daggerford"); npc = await nota("Hilda, a mercadora", "npc");
  const dep = async (nome: string, kind: string, items: unknown[], prices: unknown, localId: string | null) =>
    (await db.query<{ id: string }>("insert into public.codex_storages (campaign_id, name, kind, location_id, items, prices) values ($1, $2, $3, $4, $5::jsonb, $6::jsonb) returning id", [C, nome, kind, localId, JSON.stringify(items), JSON.stringify(prices)])).rows[0].id;
  // semeia direto no banco de teste (sem os gatilhos de validação do comércio, que não fazem parte do que se testa aqui)
  await db.exec("alter table public.codex_storages disable trigger user; alter table public.codex_npc_inventory disable trigger user");
  loja = await dep("Empório da Hilda", "estoque", [{ id: "l1", itemId: "torch", quantity: 10 }, { id: "l2", itemId: "rope-hempen", quantity: 2 }], { l1: { v: 1, u: "cp" } }, local);
  bau = await dep("Baú do porão", "deposito", [{ id: "b1", itemId: "torch", quantity: 3 }, { id: "b2", itemId: "torch", quantity: 2 }], {}, null);
  await dep("Vazio", "deposito", [{ id: "v1", itemId: "dagger", quantity: 1 }], {}, null);
  // lixeira: comércio cujo local foi excluído, NPC excluído; ilimitado e sem estoque
  lixo = await nota("Local excluído");
  await dep("Loja do local excluído", "estoque", [{ id: "x1", itemId: "torch", quantity: 7 }], {}, lixo);
  const npcLixo = await nota("NPC excluído", "npc");
  await db.query("insert into public.codex_npc_inventory (note_id, campaign_id, items) values ($1, $2, $3::jsonb)", [npcLixo, C, JSON.stringify([{ id: "z1", itemId: "torch", quantity: 9 }])]);
  ilim = await dep("Loja sem fim", "estoque", [{ id: "i1", itemId: "dagger", quantity: 0 }, { id: "i2", itemId: "candle", quantity: 0 }], {}, null);
  await db.query("update public.codex_storages set unlimited = array['i1'] where id = $1", [ilim]);
  await db.query("insert into public.codex_npc_inventory (note_id, campaign_id, items) values ($1, $2, $3::jsonb)", [npc, C, JSON.stringify([{ id: "n1", itemId: "torch", quantity: 1 }])]);
  await db.query("update public.notes set deleted_at = now(), deleted_batch = gen_random_uuid() where id = any($1::uuid[])", [[lixo, npcLixo]]);
  await db.exec("alter table public.codex_storages enable trigger user; alter table public.codex_npc_inventory enable trigger user");
}, 120_000);

type Achado = { tipo: string; id: string; nome: string; quantidade: number; local?: string | null; preco?: { v: number; u: string } | null };
describe("procura de itens (0104)", () => {
  it("o mestre vê comércio com preço e local, recipiente somado, NPC sem ficha e ficha de personagem", async () => {
    const r = await procurar(U.mestre, "torch");
    expect(r.error).toBeUndefined();
    const lista = r.rows[0].r as Achado[];
    const por = (t: string) => lista.filter(a => a.tipo === t);
    expect(por("comercio")).toEqual([expect.objectContaining({ id: loja, nome: "Empório da Hilda", quantidade: 10, local: "Daggerford", preco: { v: 1, u: "cp" } })]);
    expect(por("recipiente")).toEqual([expect.objectContaining({ id: bau, quantidade: 5 })]);
    expect(por("npc")).toEqual([expect.objectContaining({ id: npc, nome: "Hilda, a mercadora", quantidade: 1 })]);
    expect(por("personagem")).toEqual([expect.objectContaining({ id: ana, quantidade: 4 })]);
    expect(lista.some(a => a.nome === "Vazio")).toBe(false);
  });
  it("não mostra o que está na lixeira: personagem, NPC e comércio de local excluídos", async () => {
    const lista = (await procurar(U.mestre, "torch")).rows[0].r as Achado[];
    expect(lista.map(a => a.nome).sort()).toEqual(["Baú do porão", "Elythelis", "Empório da Hilda", "Hilda, a mercadora"]);
    expect(lista.some(a => a.id === caio)).toBe(false);
  });
  it("estoque ilimitado vem marcado e quantidade 0 continua listada com 0 (a tela mostra 'Sem estoque')", async () => {
    const adaga = (await procurar(U.mestre, "dagger")).rows[0].r as (Achado & { ilimitado?: boolean })[];
    expect(adaga.find(a => a.id === ilim)).toMatchObject({ quantidade: 0, ilimitado: true });
    const vela = (await procurar(U.mestre, "candle")).rows[0].r as (Achado & { ilimitado?: boolean })[];
    expect(vela.find(a => a.id === ilim)).toMatchObject({ quantidade: 0, ilimitado: false });
  });
  it("item que ninguém tem devolve lista vazia; pedido inválido é recusado", async () => {
    expect((await procurar(U.mestre, "longsword")).rows[0].r).toEqual([]);
    expect((await procurar(U.mestre, "unid-abc")).error).toMatch(/operacao_invalida/);
    expect((await procurar(U.mestre, "Torch; drop")).error).toMatch(/operacao_invalida/);
  });
  it("jogador e anônimo não procuram", async () => {
    expect((await procurar(U.ana, "torch")).error).toMatch(/sem_permissao/);
    expect((await procurar(null, "torch")).error).toBeTruthy();
    expect((await procurar(U.fora, "torch")).error).toMatch(/sem_permissao/);
  });
});
