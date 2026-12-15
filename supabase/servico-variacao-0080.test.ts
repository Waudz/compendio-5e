// Migração 0080 em PostgreSQL em memória (PGlite). Dados FICTÍCIOS; não é o Supabase hospedado.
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


const servico={id:'dormir',catalogId:'acomodacao-modesta',name:'Dormir',category:'Hospedagem',unit:'Diária',price:{v:5,u:'sp'}};
const item=(id:string,definition='pao',quantity=1)=>({id,itemId:definition,quantity,equipped:false,origin:'acquired'});
const cobrar=(d:string,version:number,linhas:{character:string;quantity:number}[],op=randomUUID(),uid:string|null=U.mestre,price={v:5,u:'sp'})=>as(uid,'select public.codex_service_charge($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7) as r',[C,d,version,'dormir',JSON.stringify(price),JSON.stringify(linhas),op]);
async function personagem(name:string,coins:Record<string,number>){
 const draft={id:'p',name,level:1,publicLabels:{race:'Humano',characterClass:'Guerreiro'},inventory:[],currency:coins};
 const r=await as(U.ana,"select * from public.create_guided_character($1,'x',$2::jsonb,false,$3::jsonb)",[C,JSON.stringify(meta),JSON.stringify(draft)]);
 if(r.error)throw Error(r.error);return r.rows[0].character_id as string;
}
async function comercio(items:unknown[]=[],unlimited:string[]=[],services:unknown[]=[servico]){
 const r=await as(U.mestre,'select public.codex_commercial_create($1,null,$2,null,$3::jsonb,$4::jsonb,$5::jsonb,$6::text[],null) as r',[C,'Estalagem',JSON.stringify(items),JSON.stringify({}),JSON.stringify(services),unlimited]);
 if(r.error)throw Error(r.error);return r.rows[0].r as string;
}
async function estado(id:string){return (await db.query<{items:unknown[];coins:Record<string,number>;version:number;services:unknown[];unlimited:string[]}>('select * from public.codex_storages where id=$1',[id])).rows[0];}
async function carteira(id:string){return (await db.query<{draft:{currency:Record<string,number>;inventory:{itemId:string;quantity:number;id:string}[]}}>('select draft from public.character_sheets where character_id=$1',[id])).rows[0].draft;}
beforeAll(async()=>{
 db=new PGlite();await db.exec(stub);
 for(const f of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort())await db.exec(readFileSync(join(dir,f),'utf8'));
 for(const [n,id] of Object.entries(U))await db.query('insert into auth.users(id,email)values($1,$2)',[id,n+'@example.test']);
 C=(await rpc(U.mestre,'create_campaign','Mesa de teste','')).rows[0].r as string;
 const invite=(await rpc(U.mestre,'create_invite',C,10,7)).rows[0].r;
 await rpc(U.ana,'join_campaign',invite);
},120000);
afterAll(async()=>{await db?.close();});
describe('serviço com variação 0080',()=>{
 it('aceita a variação (texto) sem mudar o nome original e recusa variação inválida',async()=>{
  const d=await comercio();const v=(await estado(d)).version;
  expect((await rpc(U.mestre,'codex_commercial_content',C,d,v,JSON.stringify([{...servico,variation:'Sopa de galinha'}]),[])).error).toBeUndefined();
  expect((await estado(d)).services).toMatchObject([{name:'Dormir',variation:'Sopa de galinha'}]);
  const v2=(await estado(d)).version;
  expect((await rpc(U.mestre,'codex_commercial_content',C,d,v2,JSON.stringify([{...servico,variation:'x'.repeat(121)}]),[])).error).toMatch(/servicos_invalidos/);
  expect((await rpc(U.mestre,'codex_commercial_content',C,d,v2,JSON.stringify([{...servico,variation:5}]),[])).error).toMatch(/servicos_invalidos/);
  expect((await rpc(U.mestre,'codex_commercial_content',C,d,v2,JSON.stringify([{...servico,outra:'x'}]),[])).error).toMatch(/servicos_invalidos/);
 });
});
