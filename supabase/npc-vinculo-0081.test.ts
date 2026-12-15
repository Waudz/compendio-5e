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
describe('vínculo principal do NPC 0081',()=>{
 it('aceita tier e summary no NPC e recusa chave desconhecida',async()=>{
  const id=await salvarReg('npc','Mirela',{tier:'recorrente',summary:'Espiã do culto'});
  const r=await db.query<{fields:Record<string,string>}>("select (meta->'codex'->'fields') as fields from public.notes where id=$1",[id]).catch(()=>({rows:[]}));
  expect(id).toBeTruthy();void r;
  expect((await rpc(U.mestre,'codex_save',C,null,0,JSON.stringify({category:'npc',systemId:'dnd5e-2014',title:'X',fields:{naoExiste:'1'},sheet:[]}))).error).toBeTruthy();
 });
 it('o NPC tem um vínculo só (mover tira dos outros), liga a local e lista o registro',async()=>{
  const npc=await salvarReg('npc','Bram');const local=await salvarReg('location','Julkuon',{type:'Cidade'});const org=await salvarReg('organization','Culto');
  const a=(await rpc(U.mestre,'codex_npc_group_save',C,null,'Julkuon','mestre')).rows[0].r as string;
  const b=(await rpc(U.mestre,'codex_npc_group_save',C,null,'Outro','jogadores')).rows[0].r as string;
  expect((await rpc(U.mestre,'codex_npc_group_members_set',C,a,[npc])).error).toBeUndefined();
  expect((await rpc(U.mestre,'codex_npc_group_members_set',C,b,[npc])).error).toBeUndefined();
  const lista=(await rpc(U.mestre,'codex_npc_groups_list',C)).rows[0].r as {id:string;members:string[];record:string|null}[];
  expect(lista.find(g=>g.id===a)!.members).toEqual([]);expect(lista.find(g=>g.id===b)!.members).toEqual([npc]);
  expect((await rpc(U.mestre,'codex_npc_group_link',C,a,local)).error).toBeUndefined();
  expect((await rpc(U.mestre,'codex_npc_group_link',C,a,npc)).error).toMatch(/registro_invalido/);
  expect((await rpc(U.ana,'codex_npc_group_link',C,a,local)).error).toMatch(/sem_permissao/);
  const depois=(await rpc(U.mestre,'codex_npc_groups_list',C)).rows[0].r as {id:string;record:string|null}[];
  expect(depois.find(g=>g.id===a)!.record).toBe(local);
  expect((await rpc(U.mestre,'codex_npc_group_link',C,a,org)).error).toBeUndefined();
  expect((await db.query('select count(*)::int n from public.codex_npc_group_members where npc_id=$1',[npc])).rows[0]).toEqual({n:1});
 });
});

describe('migração de dados 0081 (grupos já existentes)',()=>{
 it('liga grupo ao local de mesmo nome, mantém o primeiro vínculo e guarda o extra',async()=>{
  const velho=new PGlite();await velho.exec(stub);
  const arquivos=readdirSync(dir).filter(f=>f.endsWith('.sql')).sort();
  for(const f of arquivos.filter(f=>f<'0081'))await velho.exec(readFileSync(join(dir,f),'utf8'));
  const uid=U.mestre;await velho.query('insert into auth.users(id,email)values($1,$2)',[uid,'m@example.test']);
  const camp=(await velho.query<{r:string}>("select set_config('request.jwt.claim.sub',$1,false)",[uid]),(await velho.query<{r:string}>("select public.create_campaign('Mesa','') as r")).rows[0].r);
  const save=async(category:string,title:string)=>(await velho.query<{r:string}>("select public.codex_save($1,null,0,$2::jsonb) as r",[camp,JSON.stringify({category,systemId:'dnd5e-2014',title,fields:{},sheet:[]})])).rows[0].r;
  const npc=await save('npc','Bram'),npc2=await save('npc','Cira'),loc=await save('location','Julkuon'),ambiguo1=await save('organization','Culto'),ambiguo2=await save('location','CULTO');void ambiguo1;void ambiguo2;
  const g=async(nome:string,pos:number)=>(await velho.query<{id:string}>("insert into public.codex_npc_groups(campaign_id,name,position)values($1,$2,$3) returning id",[camp,nome,pos])).rows[0].id;
  const g1=await g('Julkuon',0),g2=await g('Daggerford',1),g3=await g('culto',2);
  await velho.query("insert into public.codex_npc_group_members(group_id,npc_id)values($1,$2),($3,$2),($1,$4),($5,$4)",[g1,npc,g2,npc2,g3]);
  await velho.exec(readFileSync(join(dir,arquivos.find(f=>f.startsWith('0081'))!),'utf8'));
  const grupos=(await velho.query<{name:string;record_id:string|null}>("select name,record_id from public.codex_npc_groups order by position")).rows;
  expect(grupos[0]).toEqual({name:'Julkuon',record_id:loc});expect(grupos[1].record_id).toBeNull();expect(grupos[2].record_id).toBeNull();
  const membros=(await velho.query<{group_id:string;npc_id:string}>("select group_id,npc_id from public.codex_npc_group_members")).rows;
  expect(membros.filter(m=>m.npc_id===npc)).toEqual([{group_id:g1,npc_id:npc}]);expect(membros.filter(m=>m.npc_id===npc2)).toHaveLength(1);
  const extras=(await velho.query<{group_id:string;npc_id:string}>("select group_id,npc_id from public.codex_npc_group_members_extras")).rows;expect(extras).toHaveLength(2);expect(extras).toContainEqual({group_id:g2,npc_id:npc});expect(extras).toContainEqual({group_id:g3,npc_id:npc2});
  await velho.close();
 },120000);
});
