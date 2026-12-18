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
 await expect(rpc(master,'codex_npc_inventory_save',cid,npc,1,JSON.stringify([{id:'a',itemId:'x',quantity:-1}]),'{}')).rejects.toThrow(/inventario_invalido/);
 await expect(rpc(master,'codex_npc_inventory_save',cid,npc,1,'[]',JSON.stringify({gp:-1}))).rejects.toThrow(/moedas_invalidas/);
 await expect(rpc(master,'codex_npc_inventory_save',cid,local,0,'[]','{}')).rejects.toThrow(/npc_indisponivel/);
});
const encontros=()=>db.query<{state:{encontros:{id:string;recompensas?:{id:string;nome:string;quantidade:number;moeda?:string}[]}[]};version:number}>('select state,version::int as version from public.campaign_encounters where campaign_id=$1',[cid]).then(r=>r.rows[0]);
const inventario=()=>db.query<Inv>('select items,coins,version from public.codex_npc_inventory where note_id=$1',[npc]).then(r=>r.rows[0]);
const coletar=(item:string|null,moeda:string|null,q:number,n:number,versao:number,encontro='e1')=>rpc(master,'codex_npc_loot_collect',cid,npc,item,moeda,q,op(n),encontro,versao,'Poção') as Promise<Inv&{encounterVersion:number}>;
it('não existe retirada sem destino; personagem inválido não retira nada',async()=>{
 await expect(rpc(master,'codex_npc_inventory_take',cid,npc,'a',null,1,op(1),null)).rejects.toThrow(/operacao_invalida/);
 await expect(rpc(master,'codex_npc_inventory_take',cid,npc,'a',null,1,op(5),local)).rejects.toThrow(/destino_invalido/);
 expect((await inventario()).items).toHaveLength(2);
});
it('coleta: retirada e recompensa juntas; falha ao gravar o encontro não tira nada do NPC; repetição não duplica',async()=>{
 await expect(coletar('b',null,1,2,0)).rejects.toThrow(/encontro_indisponivel/);
 await como(master,()=>db.query('insert into public.campaign_encounters(campaign_id,state,version) values($1,$2,1)',[cid,JSON.stringify({encontros:[{id:'e1',nome:'Emboscada',participantes:[]}]})]));
 const antes=await inventario();
 // versão antiga, encontro inexistente e falha da própria gravação do encontro: nada muda em nenhum dos dois lados
 await expect(coletar('b',null,2,2,7)).rejects.toThrow(/conflito_de_encontro/);
 await expect(coletar('b',null,2,2,1,'outro')).rejects.toThrow(/encontro_indisponivel/);
 await db.exec("create function public.falha_encontro() returns trigger language plpgsql as $$ begin raise exception 'falha_ao_salvar_encontro'; end $$; create trigger falha before update on public.campaign_encounters for each row execute function public.falha_encontro()");
 await expect(coletar('b',null,2,2,1)).rejects.toThrow(/falha_ao_salvar_encontro/);
 await db.exec('drop trigger falha on public.campaign_encounters; drop function public.falha_encontro()');
 expect(await inventario()).toEqual(antes);expect((await encontros()).version).toBe(1);
 const a=await coletar('b',null,2,2,1);
 expect(a.encounterVersion).toBe(2);expect(a.items.find(i=>i.id==='b')!.quantity).toBe(1);
 // a resposta se perdeu: repetir a mesma operação (mesmo com a versão antiga) não retira nem premia de novo
 expect((await coletar('b',null,2,2,1)).items).toEqual(a.items);
 expect((await encontros()).state.encontros[0].recompensas).toEqual([expect.objectContaining({id:op(2),quantidade:2,nome:'Frasco azul'})]);
 await expect(coletar('b',null,2,3,2)).rejects.toThrow(/quantidade_insuficiente/);
 const m=await coletar(null,'gp',4,4,2);expect(m.coins.gp).toBe(6);
 expect((await encontros()).state.encontros[0].recompensas![1]).toMatchObject({moeda:'gp',quantidade:4});
 await expect(rpc(player,'codex_npc_loot_collect',cid,npc,'a',null,1,op(9),'e1',3,'x')).rejects.toThrow(/sem_permissao/);
});
const ficha=(extra:Record<string,unknown>)=>({id:'',name:'Aldric',ruleset:'5e-2014',catalogueVersion:'character-srd-2014-v2',baseAbilities:{str:10,dex:10,con:10,int:10,wis:10,cha:10},raceId:'human',backgroundId:'acolyte',classId:'fighter',level:1,decisions:[],inventory:[],currentHp:10,temporaryHp:0,spentResources:{},currency:{cp:0,sp:0,gp:0},_protocolo:2,...extra});
const versaoDe=async(id:string)=>(await db.query<{version:number}>('select version from public.campaign_codex where id=$1',[id])).rows[0].version;
const trocar=async(id:string,nova:unknown,n:number,confirmar:string|null=null,revisao:number|null=null)=>rpc(master,'codex_npc_sheet_replace',cid,id,await versaoDe(id),nova===null?null:JSON.stringify(nova),op(n),revisao,confirmar);
it('troca de ficha SÓ com moedas: elas passam ao NPC e voltam para a próxima ficha, sem duplicar',async()=>{
 const outro=await rpc(master,'codex_save',cid,null,0,JSON.stringify({category:'npc',systemId:'dnd5e-2014',title:'Brana',description:[],fields:{},sheet:[]})) as string;
 await trocar(outro,{tipo:'personagem',draft:ficha({id:outro,currency:{cp:0,sp:0,gp:25}})},20);
 const estado=async()=>(await db.query<{items:unknown[];coins:Record<string,number>}>('select items,coins from public.codex_npc_inventory where note_id=$1',[outro])).rows[0];
 const planilha=async()=>(await db.query<{draft:{currency:Record<string,number>;inventory:unknown[]};revision:number}>('select draft,revision from public.character_sheets where character_id=$1',[outro])).rows[0];
 expect((await planilha()).draft.currency).toEqual({gp:25});
 // sem confirmação a troca é recusada e nada se move
 await expect(trocar(outro,null,21,null,(await planilha()).revision)).rejects.toThrow(/confirmacao_exigida/);
 expect((await planilha()).draft.currency).toEqual({gp:25});expect((await estado()).coins).toEqual({});
 await trocar(outro,null,22,'remover-ficha',(await planilha()).revision);
 expect(await planilha()).toBeUndefined();expect((await estado()).coins).toEqual({gp:25});
 // nova ficha de personagem recebe o que o NPC guardava, e o inventário do NPC fica vazio
 await trocar(outro,{tipo:'personagem',draft:ficha({id:outro,inventory:[{id:'x',itemId:'longsword',quantity:1,equipped:false,origin:'starting'}],currency:{gp:5}})},23);
 expect((await planilha()).draft.currency).toEqual({gp:30});expect((await estado()).coins).toEqual({});expect((await estado()).items).toEqual([]);
});
it('falha na troca não move nada; itens da ficha passam ao NPC ao remover',async()=>{
 const outro=await rpc(master,'codex_save',cid,null,0,JSON.stringify({category:'npc',systemId:'dnd5e-2014',title:'Corvo',description:[],fields:{},sheet:[]})) as string;
 await trocar(outro,{tipo:'personagem',draft:ficha({id:outro,inventory:[{id:'x',itemId:'longsword',quantity:1,equipped:true,origin:'acquired'}]})},30);
 const linhas=()=>db.query('select (select count(*) from public.character_sheets where character_id=$1) as fichas,(select items from public.codex_npc_inventory where note_id=$1) as itens',[outro]).then(r=>r.rows[0]);
 const antes=await linhas();
 await expect(trocar(outro,null,31,'remover-ficha',999)).rejects.toThrow(/conflito_de_revisao/);
 await expect(rpc(master,'codex_npc_sheet_replace',cid,outro,1,null,op(32),1,'remover-ficha')).rejects.toThrow(/conflito_de_versao/);
 expect(await linhas()).toEqual(antes);
 const rev=(await db.query<{revision:number}>('select revision from public.character_sheets where character_id=$1',[outro])).rows[0].revision;
 await trocar(outro,null,33,'remover-ficha',rev);
 expect(await linhas()).toMatchObject({fichas:0,itens:[expect.objectContaining({itemId:'longsword',quantity:1})]});
});
it('a reversão recusa apagar o que existe e, com os inventários vazios, remove só o que a 0025 criou',async()=>{
 const down=readFileSync(join(__dirname,'rollback','0025_inventario_npc_down.sql'),'utf8');
 await expect(db.exec(down)).rejects.toThrow(/reversao_0025_recusada/);await db.exec('rollback');
 await db.exec("update public.codex_npc_inventory set items='[]', coins='{}'");
 await db.exec(down);
 expect((await db.query("select 1 from pg_proc where proname like 'codex_npc_inventory%'")).rows).toHaveLength(0);
 expect((await db.query('select 1 from public.campaign_codex where id=$1',[npc])).rows).toHaveLength(1);
});
