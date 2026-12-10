// Migração 0050 (PROPOSTA) em PostgreSQL em memória (PGlite). Dados FICTÍCIOS; não é o Supabase hospedado.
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
const ficha=JSON.stringify([{k:'bloco-ca',l:'Classe de armadura',v:'{"ca":13}'},{k:'ac',l:'Classe de Armadura',v:'13 SECRETA'},{k:'con-habitat',l:'Habitat',v:'Pântanos'},{k:'hab-mordida',l:'Mordida',v:'Morde com muitas bocas.'}]);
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

it('o jogador recebe só conhecimento enciclopédico, nunca mecânica, e os textos sobrevivem à edição do registro',async()=>{
 await nivel('especializado',['name','sheet:bloco-ca','sheet:ac','sheet:con-habitat','sheet:hab-mordida']);
 const visto=(await doJogador())!;
 expect(visto.sheet?.map(s=>s.k)).toEqual(['con-habitat','hab-mordida']);
 expect(JSON.stringify(visto)).not.toMatch(/SECRETA|definitionId|"ca"/);
 const versao=(await db.query<{version:number}>('select version from public.campaign_codex where id=$1',[bicho])).rows[0].version;
 await rpc(master,'codex_save',cid,bicho,versao,JSON.stringify({category:'monster',systemId:'dnd5e-2014',definitionId:'gibbering-mouther',title:'Abocanhador',fields:{},sheet:[{k:'ac',l:'Classe de Armadura',v:'13'}]}));
 expect((await doJogador())!.sheet?.map(s=>s.k)).toEqual(['con-habitat','hab-mordida']);
 await nivel('relatado',['name']);
 expect((await doJogador())!.sheet).toBeUndefined();
 expect((await db.query<{n:string}>('select knowledge_level as n from public.campaign_codex where id=$1',[bicho])).rows[0].n).toBe('relatado');
 await expect(nivel('especialista',['name'])).rejects.toThrow('nivel_invalido');
 await expect(rpc(player,'codex_encyclopedia_capability')).resolves.toBe(true);
});

it('o jogador não alcança a mecânica lendo as tabelas direto', async () => {
 await db.exec('set role authenticated');
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[player]);
 try {
  for (const sql of ['select meta::text as t from public.notes', 'select row_to_json(c)::text as t from public.campaign_codex c', 'select row_to_json(d)::text as t from public.campaign_definitions d']) {
   const r = await db.query<{ t: string }>(sql).then(x => x.rows.map(l => l.t).join(' '), () => '');
   expect(r, sql).not.toMatch(/SECRETA|Classe de Armadura|gibbering-mouther/);
  }
 } finally { await db.exec('reset role'); }
});
