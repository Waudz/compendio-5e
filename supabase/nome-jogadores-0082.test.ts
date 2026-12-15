// Migração 0081 em PostgreSQL em memória (PGlite). Dados FICTÍCIOS; não é o Supabase hospedado.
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
describe('Nome para jogadores 0082/0083',()=>{
 const titulo=async(id:string)=>((await db.query<{t:string}>('select public.codex_public_title($1) as t',[id])).rows[0].t);
 const liberar=async(id:string,revealed:string[])=>{const r=await rpc(U.mestre,'codex_knowledge_set',C,id,0,'Reconhecido',revealed,[],[]);void r;await db.query("update public.campaign_codex set revealed=$2, visible=true where id=$1",[id,revealed]);};
 it('publicName vale antes de Nome conhecido e Alcunha, e o nome real liberado vence',async()=>{
  const id=await salvarReg('npc','Beatriz Vexmoor',{knownName:'Bia',nickname:'A Sombra',publicName:'Moça do capuz'});
  await liberar(id,['knownName','nickname']);expect(await titulo(id)).toBe('Moça do capuz');
  await liberar(id,['name']);expect(await titulo(id)).toBe('Beatriz Vexmoor');
 });
 it('sem publicName tudo continua como antes (Nome conhecido, depois Alcunha, depois neutro)',async()=>{
  const a=await salvarReg('npc','Darian Vexmoor',{knownName:'Darian',nickname:'Mão Direita'});await liberar(a,['knownName']);expect(await titulo(a)).toBe('Darian');
  const b=await salvarReg('npc','Sylvanna Vexmoor',{nickname:'Herdeira das Sombras'});await liberar(b,['nickname']);expect(await titulo(b)).toBe('Herdeira das Sombras');
  const c=await salvarReg('npc','Oculto');await liberar(c,[]);expect(await titulo(c)).toBe('Pessoa desconhecida');
 });
 it('0083 converte sem mudar o que o jogador vê, e não toca em quem já mostra o nome real nem no neutro',async()=>{
  const a=await salvarReg('npc','Darian2 Vexmoor',{knownName:'Darian2'});await liberar(a,['knownName']);
  const b=await salvarReg('npc','Sylvanna2 Vexmoor',{nickname:'Herdeira2'});await liberar(b,['nickname']);
  const c=await salvarReg('npc','Goro',{});await liberar(c,[]);
  const d=await salvarReg('npc','Rudgar Aberto',{knownName:'Rud'});await liberar(d,['name','knownName']);
  const antes=[await titulo(a),await titulo(b),await titulo(c),await titulo(d)];
  await db.exec(readFileSync(join(dir,'0083_nome_para_jogadores_conversao.sql'),'utf8'));
  expect([await titulo(a),await titulo(b),await titulo(c),await titulo(d)]).toEqual(antes);
  const pn=async(id:string)=>(await db.query<{p:string|null}>("select meta#>>'{codex,publicName}' as p from public.notes where id=$1",[id])).rows[0].p;
  expect(await pn(a)).toBe('Darian2');expect(await pn(b)).toBe('Herdeira2');expect(await pn(c)).toBeNull();expect(await pn(d)).toBeNull();
  const kn=(await db.query<{k:string|null}>("select meta#>>'{codex,knownName}' as k from public.notes where id=$1",[a])).rows[0].k;expect(kn).toBe('Darian2');
  const rev=(await db.query<{r:string[]}>("select revealed as r from public.campaign_codex where id=$1",[a])).rows[0].r;expect(rev).toEqual(['knownName']);
  await db.exec(readFileSync(join(dir,'0083_nome_para_jogadores_conversao.sql'),'utf8'));expect(await pn(a)).toBe('Darian2');
 });
});
