// Migração 0049 (PROPOSTA) em PostgreSQL em memória (PGlite). Dados FICTÍCIOS; não é o Supabase hospedado.
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {PGlite} from '@electric-sql/pglite';
import {beforeAll,afterAll,it,expect} from 'vitest';
import {storageStub} from './stub-storage';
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
let db:PGlite,cid:string,bicho:string;
const master='00000000-0000-4000-8000-000000000001', player='00000000-0000-4000-8000-000000000002';
async function rpc(who:string,fn:string,...args:unknown[]){
 await db.exec('set role authenticated');
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[who]);
 try{return (await db.query<{r:unknown}>(`select public.${fn}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as r`,args)).rows[0].r;}
 finally{await db.exec('reset role');}
}
type Ent={id:string;title:string;sheet?:{k:string;v:string}[]};
const doJogador=async()=>(await rpc(player,'codex_list',cid) as Ent[]).find(e=>e.id===bicho);
const ficha=JSON.stringify([{k:'bloco-ca',l:'Classe de armadura',v:'{"ca":13}'},{k:'bloco-acoes',l:'Ações e reações',v:'{"acoes":[{"n":"Mordida SECRETA"}]}'}]);
const nivel=async(n:string,chaves:string[])=>rpc(master,'codex_knowledge_set',cid,bicho,(await db.query<{version:number}>('select version from public.campaign_codex where id=$1',[bicho])).rows[0].version,n,'{'+chaves.join(',')+'}','{}',ficha);
const avisos=async()=>(await db.query<{n:number}>('select count(*)::int as n from public.codex_notifications where entry_id=$1',[bicho])).rows[0].n;
beforeAll(async()=>{
 db=new PGlite();await db.exec(stub);
 for(const f of readdirSync(join(__dirname,'migrations')).filter(x=>x.endsWith('.sql')).sort())await db.exec(readFileSync(join(__dirname,'migrations',f),'utf8'));
 await db.query('insert into auth.users(id,email) values($1,$2),($3,$4)',[master,'m@example.invalid',player,'p@example.invalid']);
 cid=await rpc(master,'create_campaign','Teste','') as string;
 await rpc(player,'join_campaign',await rpc(master,'create_invite',cid,10,7));
 bicho=await rpc(master,'codex_save',cid,null,0,JSON.stringify({category:'monster',systemId:'dnd5e-2014',definitionId:'gibbering-mouther',title:'Abocanhador',fields:{},sheet:[]})) as string;
});
afterAll(async()=>{await db?.close();});

it('o jogador recebe só os blocos liberados da criatura, sem a definição, e é avisado uma vez',async()=>{
 expect(await doJogador()).toBeUndefined();
 await nivel('conhecido',['name','sheet:bloco-ca']);
 const parcial=(await doJogador())!;
 expect(parcial.sheet?.map(s=>s.k)).toEqual(['bloco-ca']);
 expect(JSON.stringify(parcial)).not.toMatch(/SECRETA|definitionId|gibbering/i);
 const antes=await avisos();
 await nivel('conhecido',['name','sheet:bloco-ca']);
 expect(await avisos()).toBe(antes);
 await nivel('conhecido',['name','sheet:bloco-ca','sheet:bloco-acoes']);
 expect((await doJogador())!.sheet?.map(s=>s.k)).toEqual(['bloco-ca','bloco-acoes']);
 expect(await avisos()).toBe(antes+1);
 await nivel('identificado',['name']);
 expect((await doJogador())!.sheet).toBeUndefined();
 await expect(rpc(player,'codex_monster_knowledge_capability')).resolves.toBe(true);
});
