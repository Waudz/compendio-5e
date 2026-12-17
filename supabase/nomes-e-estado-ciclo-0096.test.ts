// PostgreSQL descartável: identidade do personagem em estado NPC (0086) com as políticas reais. Nenhuma conexão com produção.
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

const sql = (...p: string[]) => readFileSync(join(__dirname, ...p), "utf8");
const migracoes = () => readdirSync(join(__dirname, "migrations")).filter(x => x.endsWith(".sql")).sort();
const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const mestre = uid(1), ana = uid(2), beto = uid(3), fora = uid(4);
type Row = Record<string, unknown>;
let db: PGlite, campanha: string, outra: string;

async function como(user: string | null, texto: string, args: unknown[] = []) {
  await db.exec(`set role ${user ? "authenticated" : "anon"}`);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user ?? ""]);
  try { return { rows: (await db.query<Row>(texto, args)).rows, error: undefined as string | undefined }; }
  catch (e) { return { rows: [] as Row[], error: (e as Error).message }; }
  finally { await db.exec("reset role"); }
}
const chamar = (user: string | null, fn: string, ...args: unknown[]) => como(user, `select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(",")}) as r`, args);
const admin = async (texto: string, args: unknown[] = []) => (await db.query<Row>(texto, args)).rows;

async function preparar(banco: PGlite, ate?: string) {
  await banco.exec(stub);
  for (const f of migracoes()) { if (ate && f >= ate) break; await banco.exec(sql("migrations", f)); }
}
async function criarContas() {
  for (let i = 1; i <= 4; i++) await db.query("insert into auth.users(id,email) values($1,$2)", [uid(i), `sintetico${i}@example.invalid`]);
  campanha = (await chamar(mestre, "create_campaign", "A", "")).rows[0].r as string;
  outra = (await chamar(fora, "create_campaign", "B", "")).rows[0].r as string;
  for (const jogador of [ana, beto]) {
    const convite = (await chamar(mestre, "create_invite", campanha, 10, 7)).rows[0].r;
    expect((await chamar(jogador, "join_campaign", convite)).error).toBeUndefined();
  }
}
const oculto = { mode: "hidden" }, real = { mode: "real" };
const meta = { identidadePublica: { settings: { imageUrl: null, title: "", name: real, surname: real, race: oculto, characterClass: real, level: real, description: "Descrição pública" }, card: { imageUrl: null, title: "", name: "x", surname: null, race: null, characterClass: null, level: null, description: "" } } };
const ficha = (nome: string) => ({ id: "x",  name: nome, nickname: "Alcunha de " + nome, level: 3, classId: "fighter", publicLabels: { race: "Anão", characterClass: "Guerreiro" }, inventory: [{ id: "i1", itemId: "longsword", quantity: 1, equipped: false, origin: "acquired" }], currentHp: 13, story: { ocupacao: "Batedora", naturalidade: "Montanhas", residencia: "Daggerford", descricao: "Mulher alta de trança", historia: "Fugiu do norte." } });
async function criar(dono: string, nome: string, publicar = true, onde = campanha) {
  const r = await como(dono, "select * from public.create_guided_character($1,'x',$2::jsonb,$3,$4::jsonb)", [onde, JSON.stringify(meta), publicar, JSON.stringify(ficha(nome))]);
  expect(r.error).toBeUndefined();
  return r.rows[0].character_id as string;
}
const acao = (quem: string | null, ids: string | string[], nome: string, extra: { op?: string; revisoes?: Record<string, number>; destino?: string; campanha?: string; confirmacao?: string | null } = {}) =>
  como(quem, "select public.character_lifecycle($1,$2::uuid[],$3,$4,$5::jsonb,$6,$7) as r",
    [extra.campanha ?? campanha, Array.isArray(ids) ? ids : [ids], nome, extra.op ?? crypto.randomUUID(), JSON.stringify(extra.revisoes ?? {}), extra.destino ?? null,
      extra.confirmacao !== undefined ? extra.confirmacao : nome === "excluir" ? "excluir-sem-recuperacao" : null]);
/** Todo o texto guardado no banco (inclusive esquemas privados), para provar que um conteúdo não sobrou em lugar nenhum. */
async function ondeAparece(trecho: string) {
  const tabelas = await admin("select format('%I.%I', schemaname, tablename) as t from pg_tables where schemaname in ('public','private','private_ficha','private_combates')") as { t: string }[];
  const achadas: string[] = [];
  for (const { t } of tabelas) if ((await admin(`select 1 from ${t} x where x::text like $1 limit 1`, [`%${trecho}%`])).length) achadas.push(t);
  return achadas;
}
const copias = async (id: string) => admin("select acao, copia is not null as tem, copia_expira_em from private_ficha.ciclo_eventos where character_id=$1 order by id", [id]) as Promise<{ acao: string; tem: boolean; copia_expira_em: Date | null }[]>;
const lerFicha = async (quem: string, id: string) => (await como(quem, "select owner_id, revision, draft from public.character_sheets where character_id=$1", [id])).rows[0] as { owner_id: string; revision: number; draft: Row } | undefined;
const revisao = async (id: string) => (await admin("select revision from public.character_sheets where character_id=$1", [id]))[0].revision as number;
const nota = async (id: string) => (await admin("select owner_id, visibility, title, meta, deleted_at, kind from public.notes where id=$1", [id]))[0];
const situacoes = async (quem: string) => (await chamar(quem, "character_states", campanha)).rows[0].r as Row[];
const situacao = async (id: string) => ((await situacoes(mestre)).find(x => x.id === id)?.state as string | undefined) ?? "ativo";
const avisos = async (quem: string) => (await como(quem, "select kind, title, read_at from public.character_notices order by id")).rows;
const salvar = async (quem: string, id: string, rev: number, nome: string) => como(quem, "select * from public.save_guided_character($1,$2,$3::jsonb)", [id, rev, JSON.stringify(ficha(nome))]);

beforeAll(async () => { db = new PGlite(); await preparar(db); await criarContas(); }, 60000);
afterAll(async () => { await db?.close(); });

describe("nome/raça públicos e estado vital do personagem NPC do ciclo (0096)", () => {
  it("o mestre define nome e raça públicos; o estado vital só chega ao jogador se liberado", async () => {
    const id = await criar(ana, "Sofia Teste");
    expect((await acao(mestre, id, "npc", { revisoes: { [id]: await revisao(id) } })).error).toBeUndefined();
    const card = async () => (await admin("select meta #> '{identidadePublica,card}' as c from public.notes where id=$1", [id]))[0].c as Record<string, string | null>;
    expect((await chamar(mestre, "character_public_set", campanha, id, ["name", "race"])).error).toBeUndefined();
    expect((await card()).name).toBe("Sofia Teste");
    expect((await chamar(ana, "character_names_set", campanha, id, "X", "Y")).error).toContain("sem_permissao");
    expect((await chamar(mestre, "character_names_set", campanha, id, "Moça de trança", "Humana das montanhas")).error).toBeUndefined();
    const lido = (await chamar(mestre, "character_knowledge_get", campanha, id)).rows[0].r as Row;
    expect(lido.nomePublico).toBe("Moça de trança"); expect(lido.racaPublica).toBe("Humana das montanhas");
    expect((await chamar(mestre, "character_public_set", campanha, id, ["name", "race"])).error).toBeUndefined();
    const c = await card();
    expect(c.name).toBe("Moça de trança"); expect(c.race).toBe("Humana das montanhas");
    // sem nome público: volta ao real
    expect((await chamar(mestre, "character_names_set", campanha, id, "", "")).error).toBeUndefined();
    expect((await chamar(mestre, "character_public_set", campanha, id, ["name", "race"])).error).toBeUndefined();
    expect((await card()).name).toBe("Sofia Teste");
    // estado vital: mestre grava pela função existente; jogador só vê se liberado
    expect((await chamar(mestre, "character_life_set", campanha, id, { estado: "morto" }, crypto.randomUUID())).error).toBeUndefined();
    expect((await chamar(mestre, "character_vital_get", campanha, id)).rows[0].r).toBe("morto");
    expect((await chamar(beto, "character_vital_get", campanha, id)).rows[0].r).toBeNull();
    expect((await chamar(mestre, "character_knowledge_set", campanha, id, null, ["vitalStatus"], true)).error).toBeUndefined();
    expect((await chamar(beto, "character_vital_get", campanha, id)).rows[0].r).toBe("morto");
    expect((await chamar(fora, "character_vital_get", campanha, id)).error).toContain("sem_permissao");
  }, 60000);
});
