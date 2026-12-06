// Banco local descartável (PGlite): armazenamentos: religar e coletar em encontro (0040).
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

let db:PGlite,cid:string,npc:string,local:string,outro:string;
const master='00000000-0000-4000-8000-000000000001', player='00000000-0000-4000-8000-000000000002';
async function como<T>(who:string|null,f:()=>Promise<T>){
 await db.exec(`set role ${who?'authenticated':'anon'}`);
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[who??'']);
 try{return await f();}finally{await db.exec('reset role');}
}
const rpc=(who:string|null,fn:string,...args:unknown[])=>como(who,async()=>(await db.query<{r:unknown}>(`select public.${fn}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as r`,args)).rows[0].r);
const op=(n:number)=>`00000000-0000-4000-8000-0000000004${String(n).padStart(2,'0')}`;
const linha=(id:string)=>db.query<{note_id:string|null;location_id:string|null;items:{id:string;quantity:number}[];coins:Record<string,number>;prices:Record<string,unknown>;version:number}>('select note_id,location_id,items,coins,prices,version from public.codex_storages where id=$1',[id]).then(r=>r.rows[0]);
const enc=()=>db.query<{state:{encontros:{recompensas?:{id:string;nome:string;quantidade:number;moeda?:string;itemId?:string}[]}[]};version:number}>('select state,version::int as version from public.campaign_encounters where campaign_id=$1',[cid]).then(r=>r.rows[0]);
beforeAll(async()=>{
 db=new PGlite();await db.exec(stub);
 for(const f of readdirSync(join(__dirname,'migrations')).filter(x=>x.endsWith('.sql')).sort())await db.exec(readFileSync(join(__dirname,'migrations',f),'utf8'));
 await db.query('insert into auth.users(id,email) values($1,$2),($3,$4)',[master,'m@example.invalid',player,'p@example.invalid']);
 cid=await rpc(master,'create_campaign','Teste','') as string;
 await rpc(player,'join_campaign',await rpc(master,'create_invite',cid,10,7));
 const dados=(category:string,title:string)=>JSON.stringify({category,systemId:'dnd5e-2014',title,description:[],fields:{},sheet:[]});
 npc=await rpc(master,'codex_save',cid,null,0,dados('npc','Aldric')) as string;
 local=await rpc(master,'codex_save',cid,null,0,dados('location','Valebruma')) as string;
 outro=await rpc(master,'codex_save',cid,null,0,dados('npc','Bruna')) as string;
 await como(master,()=>db.query('insert into public.campaign_encounters(campaign_id,state,version) values($1,$2,1)',[cid,JSON.stringify({encontros:[{id:'e1',nome:'Masmorra',participantes:[]}]})]));
});
afterAll(async()=>{await db?.close();});

it('religar NPC e local depois de criado: só o mestre; os dois são opcionais; o conteúdo e a versão seguem',async()=>{
 expect(await rpc(player,'codex_storage_capability')).toBe(true);
 const id=await rpc(master,'codex_storage_save',cid,null,null,'Baú da cripta','deposito',null) as string;   // sem NPC e sem local
 await expect(rpc(player,'codex_storage_link',cid,id,npc,local)).rejects.toThrow(/sem_permissao/);
 await rpc(master,'codex_storage_link',cid,id,npc,local);
 expect(await linha(id)).toMatchObject({note_id:npc,location_id:local,version:2});
 await rpc(master,'codex_storage_link',cid,id,null,local);        // desvincula o NPC
 expect(await linha(id)).toMatchObject({note_id:null,location_id:local});
 await rpc(master,'codex_storage_link',cid,id,outro,null);        // troca o NPC e solta o local
 expect(await linha(id)).toMatchObject({note_id:outro,location_id:null});
 await expect(rpc(master,'codex_storage_link',cid,id,local,null)).rejects.toThrow(/npc_indisponivel/);       // um local não é NPC
 await expect(rpc(master,'codex_storage_link',cid,id,null,npc)).rejects.toThrow(/local_indisponivel/);
 await expect(rpc(master,'codex_storage_link',cid,'00000000-0000-4000-8000-0000000009ff',null,null)).rejects.toThrow(/deposito_indisponivel/);
});

it('coleta do recipiente no encontro: sai do mesmo recipiente, vira recompensa, e repetir a operação não retira de novo',async()=>{
 const id=await rpc(master,'codex_storage_save',cid,null,null,'Baú da masmorra','deposito',local) as string;
 const v=(await linha(id)).version;
 await rpc(master,'codex_storage_content',cid,id,v,JSON.stringify([{id:'a',itemId:'longsword',quantity:3,equipped:false,origin:'acquired'}]),JSON.stringify({gp:50}),JSON.stringify({a:{v:15,u:'gp'}}));
 let e=await enc();
 await expect(rpc(player,'codex_storage_loot_collect',cid,id,'a',null,1,op(1),'e1',e.version,'Espada')).rejects.toThrow(/sem_permissao/);
 await rpc(master,'codex_storage_loot_collect',cid,id,'a',null,2,op(1),'e1',e.version,'Espada longa');
 expect((await linha(id)).items).toMatchObject([{id:'a',quantity:1}]);
 e=await enc();
 expect(e.state.encontros[0].recompensas).toMatchObject([{id:op(1),quantidade:2,itemId:'longsword'}]);
 await rpc(master,'codex_storage_loot_collect',cid,id,'a',null,2,op(1),'e1',e.version-1,'Espada longa');   // resposta perdida: mesma operação
 expect((await linha(id)).items).toMatchObject([{id:'a',quantity:1}]);
 expect((await enc()).state.encontros[0].recompensas).toHaveLength(1);
 await rpc(master,'codex_storage_loot_collect',cid,id,null,'gp',30,op(2),'e1',(await enc()).version,'Ouro');
 expect((await linha(id)).coins).toMatchObject({gp:20});
 await expect(rpc(master,'codex_storage_loot_collect',cid,id,null,'gp',99,op(3),'e1',(await enc()).version,'Ouro')).rejects.toThrow(/moedas_insuficientes/);
 await expect(rpc(master,'codex_storage_loot_collect',cid,id,'a',null,5,op(4),'e1',(await enc()).version,'x')).rejects.toThrow(/quantidade_insuficiente/);
 await expect(rpc(master,'codex_storage_loot_collect',cid,id,'a',null,1,op(5),'e1',1,'x')).rejects.toThrow(/conflito_de_encontro/);   // versão antiga do encontro
 expect((await linha(id)).items).toMatchObject([{id:'a',quantity:1}]);   // as recusas não retiraram nada
 await rpc(master,'codex_storage_loot_collect',cid,id,'a',null,1,op(6),'e1',(await enc()).version,'Espada longa');
 const f=await linha(id);expect(f.items).toEqual([]);expect(f.prices).toEqual({});   // a última unidade sai com o preço
});
