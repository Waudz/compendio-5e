// Banco local descartável (PGlite); a 0025 é proposta e não é aplicada remotamente.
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

let db:PGlite,cid:string,npc:string,local:string;
const master='00000000-0000-4000-8000-000000000001', player='00000000-0000-4000-8000-000000000002';
async function como<T>(who:string|null,f:()=>Promise<T>){
 await db.exec(`set role ${who?'authenticated':'anon'}`);
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[who??'']);
 try{return await f();}finally{await db.exec('reset role');}
}
const rpc=(who:string|null,fn:string,...args:unknown[])=>como(who,async()=>(await db.query<{r:unknown}>(`select public.${fn}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as r`,args)).rows[0].r);
type Inv={items:{id:string;itemId:string;quantity:number}[];coins:Record<string,number>;version:number};
const itens=JSON.stringify([{id:'a',itemId:'longsword',quantity:1},{id:'b',itemId:'potion-of-healing',quantity:3,customName:'Frasco azul'}]);
const op=(n:number)=>`00000000-0000-4000-8000-0000000001${String(n).padStart(2,'0')}`;
beforeAll(async()=>{
 db=new PGlite();await db.exec(stub);
 for(const f of readdirSync(join(__dirname,'migrations')).filter(x=>x.endsWith('.sql')).sort())await db.exec(readFileSync(join(__dirname,'migrations',f),'utf8'));
 await db.query('insert into auth.users(id,email) values($1,$2),($3,$4)',[master,'m@example.invalid',player,'p@example.invalid']);
 cid=await rpc(master,'create_campaign','Teste','') as string;
 await rpc(player,'join_campaign',await rpc(master,'create_invite',cid,10,7));
 const dados=(category:string,title:string)=>JSON.stringify({category,systemId:'dnd5e-2014',title,description:[],fields:{},sheet:[]});
 npc=await rpc(master,'codex_save',cid,null,0,dados('npc','Aldric')) as string;
 local=await rpc(master,'codex_save',cid,null,0,dados('location','Valebruma')) as string;
});
afterAll(async()=>{await db?.close();});

it('só o mestre grava e lê; jogador e anônimo não veem nada nem escrevem na tabela',async()=>{
 const r=await rpc(master,'codex_npc_inventory_save',cid,npc,0,itens,JSON.stringify({gp:10})) as Inv;
 expect(r).toMatchObject({version:1,coins:{gp:10}});
 await expect(rpc(player,'codex_npc_inventory_save',cid,npc,1,'[]','{}')).rejects.toThrow(/sem_permissao/);
 await expect(rpc(player,'codex_npc_inventory_take',cid,npc,'a',null,1,op(1),null)).rejects.toThrow(/sem_permissao/);
 await expect(rpc(null,'codex_npc_inventory_save',cid,npc,1,'[]','{}')).rejects.toThrow(/permission denied/);
 expect(await como(player,async()=>(await db.query('select * from public.codex_npc_inventory')).rows)).toEqual([]);
 expect(await como(master,async()=>(await db.query('select * from public.codex_npc_inventory')).rows)).toHaveLength(1);
 await expect(como(master,()=>db.query("update public.codex_npc_inventory set items='[]'"))).rejects.toThrow(/permission denied/);
});
it('versão antiga não sobrescreve; dados inválidos e registro que não é NPC são recusados',async()=>{
 await expect(rpc(master,'codex_npc_inventory_save',cid,npc,0,'[]','{}')).rejects.toThrow(/conflito_de_versao/);
 await expect(rpc(master,'codex_npc_inventory_save',cid,npc,1,JSON.stringify([{id:'a',itemId:'x',quantity:0}]),'{}')).rejects.toThrow(/inventario_invalido/);
 await expect(rpc(master,'codex_npc_inventory_save',cid,npc,1,'[]',JSON.stringify({gp:-1}))).rejects.toThrow(/moedas_invalidas/);
 await expect(rpc(master,'codex_npc_inventory_save',cid,local,0,'[]','{}')).rejects.toThrow(/npc_indisponivel/);
});
it('coleta retira uma única vez; repetir a operação não retira de novo e não se retira mais do que há',async()=>{
 const a=await rpc(master,'codex_npc_inventory_take',cid,npc,'b',null,2,op(2),null) as Inv;
 expect(a.items.find(i=>i.id==='b')!.quantity).toBe(1);
 expect(await rpc(master,'codex_npc_inventory_take',cid,npc,'b',null,2,op(2),null)).toEqual(a);
 await expect(rpc(master,'codex_npc_inventory_take',cid,npc,'b',null,2,op(3),null)).rejects.toThrow(/quantidade_insuficiente/);
 const c=await rpc(master,'codex_npc_inventory_take',cid,npc,null,'gp',4,op(4),null) as Inv;
 expect(c.coins.gp).toBe(6);
 await expect(rpc(master,'codex_npc_inventory_take',cid,npc,'a',null,1,op(5),local)).rejects.toThrow(/destino_invalido/);
 expect((await rpc(master,'codex_npc_inventory_take',cid,npc,'a',null,1,op(6),null) as Inv).items.map(i=>i.id)).toEqual(['b']);
});
it('a reversão recusa apagar o que existe e, com os inventários vazios, remove só o que a 0025 criou',async()=>{
 const down=readFileSync(join(__dirname,'rollback','0025_inventario_npc_down.sql'),'utf8');
 await expect(db.exec(down)).rejects.toThrow(/reversao_0025_recusada/);await db.exec('rollback');
 await db.exec("update public.codex_npc_inventory set items='[]', coins='{}'");
 await db.exec(down);
 expect((await db.query("select 1 from pg_proc where proname like 'codex_npc_inventory%'")).rows).toHaveLength(0);
 expect((await db.query('select 1 from public.campaign_codex where id=$1',[npc])).rows).toHaveLength(1);
});
