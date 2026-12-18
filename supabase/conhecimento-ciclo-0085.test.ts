// Migração 0085 em PostgreSQL em memória (PGlite). Dados FICTÍCIOS; não é o Supabase hospedado.
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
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


const salvarReg=async(category:string,title:string,fields:Record<string,string>={})=>{const r=await rpc(U.mestre,'codex_save',C,null,0,JSON.stringify({category,systemId:'dnd5e-2014',title,fields,sheet:[]}));if(r.error)throw Error(r.error);return r.rows[0].r as string;};
beforeAll(async()=>{
 db=new PGlite();await db.exec(stub);
 for(const f of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort())await db.exec(readFileSync(join(dir,f),'utf8'));
 for(const [n,id] of Object.entries(U))await db.query('insert into auth.users(id,email)values($1,$2)',[id,n+'@example.test']);
 C=(await rpc(U.mestre,'create_campaign','Mesa de teste','')).rows[0].r as string;
 const invite=(await rpc(U.mestre,'create_invite',C,10,7)).rows[0].r;
 await rpc(U.ana,'join_campaign',invite);
},120000);
afterAll(async()=>{await db?.close();});
describe('conhecimento do personagem em estado NPC (0085)',()=>{
 it('só o mestre lê e grava; nasce vazio; valida; mexe só no que foi pedido',async()=>{
  const sofia=await salvarReg('npc','Sofia');
  await db.query('delete from public.campaign_codex where id=$1',[sofia]);
  await db.query("insert into private_ficha.ciclo(character_id,campaign_id,state) values($1,$2,'npc')",[sofia,C]);
  const ativa=await salvarReg('npc','Ativa');await db.query('delete from public.campaign_codex where id=$1',[ativa]);
  const ini=(await rpc(U.mestre,'character_knowledge_get',C,sofia)).rows[0].r as {nivel:string|null;liberado:string[];visivel:boolean};
  expect(ini).toEqual({nivel:null,liberado:[],visivel:false,nomePublico:null,racaPublica:null});   // nomePublico e racaPublica vieram com a 0086/0096
  expect((await rpc(U.ana,'character_knowledge_get',C,sofia)).error).toMatch(/sem_permissao/);
  expect((await rpc(U.ana,'character_knowledge_set',C,sofia,'conhecido',['name'],true)).error).toMatch(/sem_permissao/);
  expect((await rpc(U.mestre,'character_knowledge_set',C,ativa,null,[],false)).error).toMatch(/personagem_nao_e_npc/);
  expect((await rpc(U.mestre,'character_knowledge_set',C,sofia,'inventado',[],false)).error).toMatch(/valor_invalido/);
  expect((await rpc(U.mestre,'character_knowledge_set',C,sofia,null,['ok; drop'],false)).error).toMatch(/valor_invalido/);
  expect((await rpc(U.mestre,'character_knowledge_set',C,sofia,'reconhecido',['race','name','name'],true)).error).toBeUndefined();
  expect((await rpc(U.mestre,'character_knowledge_get',C,sofia)).rows[0].r).toEqual({nivel:'reconhecido',liberado:['name','race'],visivel:true,nomePublico:null,racaPublica:null});
 });
});
