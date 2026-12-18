// PostgreSQL descartável: fixados por usuário e grupos de NPCs, com contas sintéticas de mestre, jogador e estranho.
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

let db: PGlite, cid: string, outra: string;
const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const mestre = uid(1), jogador = uid(2), estranho = uid(3);
async function como(user: string, sql: string, args: unknown[] = []) {
  await db.exec("set role authenticated");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
  try { return (await db.query<Record<string, unknown>>(sql, args)).rows; } finally { await db.exec("reset role"); }
}
const rpc = async (user: string, fn: string, ...args: unknown[]) => (await como(user, `select public.${fn}(${args.map((_, i) => "$" + (i + 1)).join(",")}) as r`, args))[0]?.r;
const npc = async (campanha: string, titulo: string, visivel: boolean) => {
  const dados = { category: "npc", systemId: "dnd5e-2014", title: titulo, description: [], secret: "", fields: {} };
  const id = await rpc(mestre, "codex_save", campanha, null, 0, JSON.stringify(dados)) as string;
  if (visivel) await db.query("update public.campaign_codex set visible=true, revealed=array['name'] where id=$1", [id]);
  return id;
};
const grupos = async (user: string, campanha = cid) => (await rpc(user, "codex_npc_groups_list", campanha)) as { id: string; name: string; visibility: string; members: string[] }[];

let dain: string, brann: string, oculto: string;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(stub);
  for (const f of readdirSync(join(__dirname, "migrations")).filter(x => x.endsWith(".sql")).sort()) await db.exec(readFileSync(join(__dirname, "migrations", f), "utf8"));
  for (let i = 1; i <= 3; i++) await db.query("insert into auth.users(id,email) values($1,$2)", [uid(i), `s${i}@example.invalid`]);
  cid = (await como(mestre, "select public.create_campaign('A','') as r"))[0].r as string;
  outra = (await como(mestre, "select public.create_campaign('B','') as r"))[0].r as string;
  await db.query("insert into public.campaign_members(campaign_id,user_id,role) values($1,$2,'jogador')", [cid, jogador]);
  dain = await npc(cid, "Dain", true); brann = await npc(cid, "Brann", true); oculto = await npc(cid, "Segredo", false);
}, 120_000);
afterAll(async () => { await db.close(); });

describe("0057: fixados por usuário e campanha", () => {
  const a = uid(901), b = uid(902), c = uid(903);
  it("cada usuário grava e lê só a própria ordem; repetidos e ids inválidos são descartados", async () => {
    expect(await rpc(jogador, "codex_pins_capability")).toBe(true);
    await rpc(jogador, "codex_pins_save", cid, "locais", [a, b, a, "nao-e-id", c]);
    expect(await rpc(jogador, "codex_pins_list", cid)).toEqual({ locais: [a, b, c] });
    expect(await rpc(mestre, "codex_pins_list", cid)).toEqual({});
    await rpc(mestre, "codex_pins_save", cid, "locais", [c]);
    expect(await rpc(jogador, "codex_pins_list", cid)).toEqual({ locais: [a, b, c] });
    await rpc(jogador, "codex_pins_save", cid, "locais", []);
    expect(await rpc(jogador, "codex_pins_list", cid)).toEqual({ locais: [] });   // a linha vazia continua existindo
  });
  it("campanhas são isoladas, quem não é membro não lê nem grava, e a tabela só mostra as linhas do próprio usuário (RLS)", async () => {
    await rpc(mestre, "codex_pins_save", outra, "personagens", [a]);
    expect(await rpc(mestre, "codex_pins_list", cid)).toEqual({ locais: [c] });
    await expect(rpc(estranho, "codex_pins_list", cid)).rejects.toThrow(/sem_permissao/);
    await expect(rpc(estranho, "codex_pins_save", cid, "locais", [a])).rejects.toThrow(/sem_permissao/);
    await expect(rpc(jogador, "codex_pins_list", outra)).rejects.toThrow(/sem_permissao/);
    expect((await como(jogador, "select * from public.codex_user_pins")).length).toBe(1);
    expect((await como(estranho, "select * from public.codex_user_pins")).length).toBe(0);
    await expect(como(jogador, "insert into public.codex_user_pins(campaign_id,user_id,section) values($1,$2,'locais')", [cid, mestre])).rejects.toThrow();
    await expect(rpc(jogador, "codex_pins_save", cid, "diario", [a])).rejects.toThrow(/secao_invalida/);
  });
});

describe("0057: grupos de NPCs", () => {
  let vilao: string, sessao: string;
  it("só o mestre cria, renomeia, reordena e exclui; nomes repetidos são recusados", async () => {
    expect(await rpc(mestre, "codex_npc_groups_capability")).toBe(true);
    vilao = await rpc(mestre, "codex_npc_group_save", cid, null, "Vilões", "mestre") as string;
    sessao = await rpc(mestre, "codex_npc_group_save", cid, null, "Próxima sessão", "jogadores") as string;
    await expect(rpc(jogador, "codex_npc_group_save", cid, null, "Meu", "jogadores")).rejects.toThrow(/sem_permissao/);
    await expect(rpc(mestre, "codex_npc_group_save", cid, null, " vilões ", "mestre")).rejects.toThrow(/nome_repetido/);
    await expect(rpc(mestre, "codex_npc_group_save", cid, null, "", "mestre")).rejects.toThrow(/nome_invalido/);
    await expect(rpc(mestre, "codex_npc_group_save", cid, null, "X", "todos")).rejects.toThrow(/visibilidade_invalida/);
    await rpc(mestre, "codex_npc_group_save", cid, vilao, "Vilões da costa", "mestre");
    expect((await grupos(mestre)).map(g => g.name)).toEqual(["Vilões da costa", "Próxima sessão"]);
    await rpc(mestre, "codex_npc_group_order", cid, [sessao, vilao]);
    expect((await grupos(mestre)).map(g => g.name)).toEqual(["Próxima sessão", "Vilões da costa"]);
  });
  it("um NPC pode estar em vários grupos; só NPCs da campanha entram", async () => {
    await rpc(mestre, "codex_npc_group_members_set", cid, vilao, [dain, oculto]);
    await rpc(mestre, "codex_npc_group_members_set", cid, sessao, [brann, dain, oculto]);
    expect((await grupos(mestre)).find(g => g.id === sessao)!.members).toEqual([brann, dain, oculto]);
    const estrangeiro = await npc(outra, "De fora", true);
    await expect(rpc(mestre, "codex_npc_group_members_set", cid, sessao, [estrangeiro])).rejects.toThrow(/npc_invalido/);
    await expect(rpc(jogador, "codex_npc_group_members_set", cid, sessao, [dain])).rejects.toThrow(/sem_permissao/);
  });
  it("o jogador só recebe grupos visíveis e, neles, só os NPCs que já conhece; não lê as tabelas", async () => {
    const dele = await grupos(jogador);
    expect(dele.map(g => g.name)).toEqual(["Próxima sessão"]);
    expect(dele[0].members).toEqual([brann, dain]);
    expect(JSON.stringify(dele)).not.toContain(oculto);
    expect((await como(jogador, "select * from public.codex_npc_groups")).length).toBe(0);
    expect((await como(jogador, "select * from public.codex_npc_group_members")).length).toBe(0);
    expect((await como(mestre, "select * from public.codex_npc_group_members")).length).toBe(3);   // 0081: o vínculo é único, então quem entra em um grupo sai dos outros (dain saiu de "vilao")
    await rpc(mestre, "codex_npc_group_save", cid, sessao, "Próxima sessão", "mestre");
    expect(await grupos(jogador)).toEqual([]);
    await expect(grupos(estranho)).rejects.toThrow(/sem_permissao/);
  });
  it("excluir o grupo preserva os NPCs e os vínculos; a campanha ao lado não é afetada", async () => {
    await rpc(mestre, "codex_npc_group_delete", cid, vilao);
    await rpc(mestre, "codex_npc_group_delete", cid, sessao);
    expect(await grupos(mestre)).toEqual([]);
    expect((await db.query("select id from public.campaign_codex where id = any($1::uuid[]) and deleted_at is null", [[dain, brann, oculto]])).rows.length).toBe(3);
    expect((await db.query("select * from public.codex_npc_group_members")).rows.length).toBe(0);
  });
});
