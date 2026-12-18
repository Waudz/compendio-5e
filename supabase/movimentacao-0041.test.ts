// Banco local descartável (PGlite): movimentação em lote (0041): venda, compra, transferência, loot e coleta.
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {PGlite} from '@electric-sql/pglite';
import {beforeAll,afterAll,it,expect} from 'vitest';
import {storageStub} from './stub-storage';
import {alterarPv, combateVazio, enviarParaCombate, lerEncontros, type Encontro} from '../src/combate';
import {marcarEnviado, sincronizarComCombate} from '../src/estadoEncontro';
import {OBTENCAO_PADRAO, podeDistribuirLoot, registrarObtencao, restante} from '../src/loot';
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

let db:PGlite,cid:string,npc:string,comprador:string,outro:string;
const master='00000000-0000-4000-8000-000000000001', player='00000000-0000-4000-8000-000000000002';
async function como<T>(who:string|null,f:()=>Promise<T>){
 await db.exec(`set role ${who?'authenticated':'anon'}`);
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[who??'']);
 try{return await f();}finally{await db.exec('reset role');}
}
const rpc=(who:string|null,fn:string,...args:unknown[])=>como(who,async()=>(await db.query<{r:unknown}>(`select public.${fn}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as r`,args)).rows[0].r);
type Inv={items:{id:string;itemId:string;quantity:number;customName?:string}[];coins:Record<string,number>};
const inv=(id:string)=>rpc(master,'codex_holder',cid,id) as Promise<Inv>;
const op=(n:number)=>`00000000-0000-4000-8000-0000000005${String(n).padStart(2,'0')}`;
const itens=JSON.stringify([{id:'a',itemId:'longsword',quantity:3},{id:'b',itemId:'potion-of-healing',quantity:5,customName:'Frasco azul'},{id:'c',itemId:'dagger',quantity:2}]);
const lote=(who:string,de:string,para:string,linhas:unknown[],pagar:boolean,n:number)=>rpc(who,'codex_trade_batch',cid,de,para,JSON.stringify(linhas),pagar,op(n));
let loja:string;
beforeAll(async()=>{
 db=new PGlite();await db.exec(stub);
 for(const f of readdirSync(join(__dirname,'migrations')).filter(x=>x.endsWith('.sql')).sort())await db.exec(readFileSync(join(__dirname,'migrations',f),'utf8'));
 await db.query('insert into auth.users(id,email) values($1,$2),($3,$4)',[master,'m@example.invalid',player,'p@example.invalid']);
 cid=await rpc(master,'create_campaign','Teste','') as string;
 await rpc(player,'join_campaign',await rpc(master,'create_invite',cid,10,7));
 const dados=(category:string,title:string)=>JSON.stringify({category,systemId:'dnd5e-2014',title,description:[],fields:{},sheet:[]});
 npc=await rpc(master,'codex_save',cid,null,0,dados('npc','Aldric')) as string;
 comprador=await rpc(master,'codex_save',cid,null,0,dados('npc','Bruna')) as string;
 outro=await rpc(master,'codex_save',cid,null,0,dados('npc','Caleb')) as string;
 await rpc(master,'codex_npc_inventory_save',cid,comprador,0,'[]',JSON.stringify({gp:100}));
 loja=await rpc(master,'codex_storage_save',cid,null,npc,'Balcão','estoque',null) as string;
 await rpc(master,'codex_storage_content',cid,loja,1,itens,'{}',JSON.stringify({a:{v:15,u:'gp'}}));
});
afterAll(async()=>{await db?.close();});

it('venda de vários itens sem pagamento: só os itens mudam; repetir o pedido não move de novo; jogador não opera',async()=>{
 expect(await rpc(player,'codex_movement_capability')).toBe(true);
 await expect(lote(player,loja,comprador,[{item:'a',quantity:1}],false,1)).rejects.toThrow(/sem_permissao/);
 await lote(master,loja,comprador,[{item:'a',quantity:2,price:{v:15,u:'gp'}},{item:'b',quantity:1,price:{v:50,u:'gp'}}],false,2);
 await lote(master,loja,comprador,[{item:'a',quantity:2,price:{v:15,u:'gp'}},{item:'b',quantity:1,price:{v:50,u:'gp'}}],false,2);   // resposta perdida
 const c=await inv(comprador);
 expect(c.coins.gp).toBe(100);                       // sem pagamento: nenhuma moeda se mexe
 expect(c.items.map(i=>[i.itemId,i.quantity,i.customName])).toEqual([['longsword',2,undefined],['potion-of-healing',1,'Frasco azul']]);
 expect((await inv(loja)).items.map(i=>[i.id,i.quantity])).toEqual([['a',1],['b',4],['c',2]]);
 expect((await inv(npc)).coins.gp ?? 0).toBe(0);
});

it('venda com desconto automático: o comprador paga, o NPC do comércio recebe, tudo junto',async()=>{
 await lote(master,loja,comprador,[{item:'a',quantity:1,price:{v:15,u:'gp'}},{item:'c',quantity:2,price:{v:2,u:'gp'}}],true,3);
 expect((await inv(comprador)).coins.gp).toBe(81);   // 100 - 15 - 4
 expect((await inv(npc)).coins.gp).toBe(19);
 expect((await inv(loja)).items.map(i=>[i.id,i.quantity])).toEqual([['a',0],['b',4],['c',0]]);   // 0094: o que zera fica como "Sem estoque"
});

it('saldo ou estoque insuficiente desfaz o lote inteiro (nenhuma linha parcial)',async()=>{
 const antes=[await inv(loja),await inv(comprador),await inv(npc)];
 await expect(lote(master,loja,comprador,[{item:'b',quantity:1,price:{v:1,u:'gp'}},{item:'b2',quantity:1,price:null}],true,4)).rejects.toThrow(/quantidade_insuficiente/);
 await expect(lote(master,loja,comprador,[{item:'b',quantity:1,price:{v:1,u:'gp'}},{item:'b',quantity:1,price:null}],true,5)).rejects.toThrow(/operacao_invalida/);   // item repetido
 await expect(lote(master,loja,comprador,[{item:'b',quantity:1,price:{v:1,u:'gp'}},{item:'b',quantity:9,price:null}],false,6)).rejects.toThrow();
 await expect(lote(master,loja,comprador,[{item:'b',quantity:4,price:{v:5000,u:'gp'}}],true,7)).rejects.toThrow(/moedas_insuficientes/);
 expect([await inv(loja),await inv(comprador),await inv(npc)]).toEqual(antes);
 await lote(master,loja,comprador,[{item:'b',quantity:1,price:{v:1,u:'gp'}}],true,7);   // a mesma operação recusada pode ser refeita depois
 expect((await inv(comprador)).coins.gp).toBe(80);
});

it('compra pelo comércio (inverso) e transferência: o comércio sem NPC usa as próprias moedas; sem ficha de NPC',async()=>{
 const sem=await rpc(master,'codex_storage_save',cid,null,null,'Barraca','estoque',null) as string;
 await rpc(master,'codex_storage_content',cid,sem,1,'[]',JSON.stringify({gp:30}),'{}');
 const a=(await inv(comprador)).items.find(i=>i.itemId==='potion-of-healing')!;
 await lote(master,comprador,sem,[{item:a.id,quantity:1,price:{v:10,u:'gp'}}],true,8);
 expect((await inv(sem)).coins.gp).toBe(20);
 expect((await inv(comprador)).coins.gp).toBe(90);
 expect((await inv(sem)).items).toMatchObject([{itemId:'potion-of-healing',quantity:1,customName:'Frasco azul'}]);
 const e=(await inv(comprador)).items.find(i=>i.itemId==='longsword')!;
 await lote(master,comprador,outro,[{item:e.id,quantity:1,price:null}],false,9);   // transferência
 expect((await inv(outro)).items).toMatchObject([{itemId:'longsword',quantity:1}]);
});

it('distribuição de loot e coleta de recipiente em lote: versão encadeada, atomicidade e repetição segura',async()=>{
 const linhas=[
  {id:'g|x',lootId:'x',origem:{tipo:'recompensa'},itemId:'dagger',nome:'Adaga',quantidade:3,coletada:0,distribuida:0},
  {id:'g|m',lootId:'m',origem:{tipo:'recompensa'},moeda:'gp',nome:'Ouro',quantidade:10,coletada:0,distribuida:0}];
 await db.query('insert into public.campaign_encounters(campaign_id,state,version) values($1,$2,1)',[cid,JSON.stringify({encontros:[{id:'e1',nome:'M',participantes:[],atual:{criaturas:[],loot:linhas}}]})]);
 const ver=()=>db.query<{version:number}>('select version::int as version from public.campaign_encounters where campaign_id=$1',[cid]).then(r=>r.rows[0].version);
 const entradas=[{line:'g|x',target:comprador,quantity:2,operation:op(20)},{line:'g|x',target:outro,quantity:1,operation:op(21)},{line:'g|m',target:comprador,quantity:4,operation:op(22)},{line:'g|m',target:outro,quantity:4,operation:op(23)}];
 await expect(rpc(player,'codex_loot_deliver_batch',cid,'e1',JSON.stringify(entradas),1)).rejects.toThrow(/sem_permissao/);
 await expect(rpc(master,'codex_loot_deliver_batch',cid,'e1',JSON.stringify(entradas),99)).rejects.toThrow(/conflito_de_encontro/);
 const dag=async(id:string)=>(await inv(id)).items.filter(i=>i.itemId==='dagger').reduce((s,i)=>s+i.quantity,0);
 const antes=[await dag(comprador),await dag(outro),(await inv(comprador)).coins.gp];
 await rpc(master,'codex_loot_deliver_batch',cid,'e1',JSON.stringify(entradas),1);
 expect([await dag(comprador),await dag(outro),(await inv(comprador)).coins.gp]).toEqual([antes[0]+2,antes[1]+1,antes[2]+4]);
 expect(await ver()).toBe(5);
 await rpc(master,'codex_loot_deliver_batch',cid,'e1',JSON.stringify(entradas),1);   // repetido: nada é entregue de novo
 expect([await dag(comprador),await dag(outro)]).toEqual([antes[0]+2,antes[1]+1]);
 // uma entrega que passa do disponível desfaz as anteriores do mesmo lote
 const v=await ver(), ouro=(await inv(comprador)).coins.gp;
 await expect(rpc(master,'codex_loot_deliver_batch',cid,'e1',JSON.stringify([{line:'g|m',target:comprador,quantity:1,operation:op(24)},{line:'g|m',target:outro,quantity:9,operation:op(25)}]),v)).rejects.toThrow(/quantidade_insuficiente/);
 expect((await inv(comprador)).coins.gp).toBe(ouro);
 expect(await ver()).toBe(v);
 // coleta em lote de um recipiente do Compêndio
 const rec=await rpc(master,'codex_storage_save',cid,null,null,'Baú','deposito',null) as string;
 await rpc(master,'codex_storage_content',cid,rec,1,JSON.stringify([{id:'a',itemId:'longsword',quantity:3},{id:'b',itemId:'dagger',quantity:2}]),JSON.stringify({gp:10}),'{}');
 const coleta=[{item:'a',quantity:2,operation:op(30),name:'Espada'},{item:'b',quantity:2,operation:op(31),name:'Adaga'},{coin:'gp',quantity:6,operation:op(32),name:'Ouro'}];
 await expect(rpc(player,'codex_storage_loot_collect_batch',cid,rec,JSON.stringify(coleta),'e1',v)).rejects.toThrow(/sem_permissao/);
 await rpc(master,'codex_storage_loot_collect_batch',cid,rec,JSON.stringify(coleta),'e1',v);
 await rpc(master,'codex_storage_loot_collect_batch',cid,rec,JSON.stringify(coleta),'e1',v);   // repetido
 const r=await inv(rec);
 expect(r.items.map(i=>[i.id,i.quantity])).toEqual([['a',1]]);
 expect(r.coins.gp).toBe(4);
 const e=await db.query<{state:{encontros:{recompensas:unknown[]}[]}}>('select state from public.campaign_encounters where campaign_id=$1',[cid]).then(x=>x.rows[0].state);
 expect(e.encontros[0].recompensas).toHaveLength(3);
 await expect(rpc(master,'codex_storage_loot_collect_batch',cid,rec,JSON.stringify([{item:'a',quantity:1,operation:op(33),name:'x'},{item:'a',quantity:1,operation:op(34),name:'x'}]),'e1',await ver())).rejects.toThrow(/quantidade_insuficiente/);
 expect((await inv(rec)).items.map(i=>[i.id,i.quantity])).toEqual([['a',1]]);   // a primeira linha do lote recusado também foi desfeita
});


it('encontro com cinco goblins, NPC e baú persistente distribui itens e moedas com sobras verificáveis',async()=>{
 const campanha=await rpc(master,'create_campaign','Covil de teste','') as string;
 const criarNpc=(title:string)=>rpc(master,'codex_save',campanha,null,0,JSON.stringify({
  category:'npc',systemId:'dnd5e-2014',title,description:[],fields:{},sheet:[],
 })) as Promise<string>;
 const guia=await criarNpc('Guia');
 const a=await criarNpc('Nara');
 const b=await criarNpc('Rui');
 const bau=await rpc(master,'codex_storage_save',campanha,null,guia,'Baú','deposito',null) as string;
 await rpc(master,'codex_storage_content',campanha,bau,1,JSON.stringify([{id:'corda',itemId:'rope-hempen-50-feet',quantity:3,customName:'Corda azul'}]),JSON.stringify({gp:9}),'{}');
 const original:Encontro={
  id:'covil',nome:'Covil',
  participantes:[...Array.from({length:5},(_,i)=>({
   id:`g${i+1}`,nome:`Goblin ${i+1}`,quantidade:1,pv:7,
   loot:[{id:'espada',itemId:'shortsword',nome:'Espada curta',quantidade:1,...(i===0?{cd:15}:{})},{id:'ouro',moeda:'gp' as const,nome:'Ouro',quantidade:5}],
  })),{id:'guia',nome:'Guia',quantidade:1,pv:12,ref:{tipo:'npc',id:guia}}],
  recompensas:[{id:'geral',moeda:'gp',nome:'Ouro geral',quantidade:10}],
  armazenamentos:[bau],
 };
 const combate=enviarParaCombate(combateVazio(),original);
 const goblin=(nome:string)=>combate.combatentes.find(c=>c.nome===nome)!.id;
 const feridos=alterarPv(alterarPv(combate,goblin('Goblin 1'),-7),goblin('Goblin 2'),-4);
 const aposCombate=sincronizarComCombate(marcarEnviado(original,original),feridos);
 const espada=aposCombate.atual!.loot!.find(l=>l.id==='c:g1#1|espada')!;
 expect(podeDistribuirLoot(aposCombate,espada)).toBe(false);
 const enc=registrarObtencao(aposCombate,'g1#1',17,OBTENCAO_PADRAO);
 expect(podeDistribuirLoot(enc,espada)).toBe(true);
 expect(enc.atual!.criaturas).toHaveLength(6);
 expect(enc.atual!.criaturas.find(c=>c.participanteId==='g1')).toMatchObject({pv:0,situacao:'derrotada'});
 expect(enc.atual!.criaturas.find(c=>c.participanteId==='g2')).toMatchObject({pv:3,situacao:'viva'});
 const gravar=(e:Encontro)=>JSON.stringify({encontros:[e]});
 const linha=()=>como(master,async()=>(await db.query<{state:{encontros:unknown[]};version:number}>(
  'select state,version::int as version from public.campaign_encounters where campaign_id=$1',[campanha],
 )).rows[0]);
 const ler=async()=>lerEncontros(JSON.stringify((await linha()).state.encontros))[0];
 await como(master,()=>db.query('insert into public.campaign_encounters(campaign_id,state,version) values($1,$2,1)',[campanha,gravar(enc)]));
 const entregar=(entradas:unknown[],versao:number)=>rpc(master,'codex_loot_deliver_batch',campanha,enc.id,JSON.stringify(entradas),versao);
 const entrada=(line:string,target:string,quantity:number,n:number)=>({line,target,quantity,operation:op(n)});
 await entregar([entrada('c:g1#1|espada',a,1,41),entrada('c:g1#1|ouro',a,3,42)],1);
 const invDaCampanha=(id:string)=>rpc(master,'codex_holder',campanha,id) as Promise<Inv>;
 expect(await invDaCampanha(a)).toMatchObject({items:[{itemId:'shortsword',quantity:1}],coins:{gp:3}});

 const loteDeOrigens=[
  entrada('c:g2#1|espada',b,1,45),entrada('c:g2#1|ouro',a,2,46),
  entrada('g|geral',a,4,47),entrada('g|geral',b,5,48),
  {...entrada('',b,1,49),storage:bau,item:'corda',name:'Corda'},
  {...entrada('',b,3,50),storage:bau,coin:'gp',name:'Ouro do baú'},
 ];
 const versao=(await linha()).version;
 const semVinculo=await rpc(master,'codex_storage_save',campanha,null,null,'Baú sem vínculo','deposito',null) as string;
 const distribuir=(quem:string, entradas:unknown[])=>rpc(quem,'codex_encounter_distribute',campanha,enc.id,JSON.stringify(entradas),versao,op(51));
 await expect(distribuir(player,loteDeOrigens)).rejects.toThrow(/sem_permissao/);
 await expect(distribuir(master,[{...entrada('',a,1,52),storage:semVinculo,coin:'gp'}])).rejects.toThrow(/deposito_indisponivel/);
 await expect(distribuir(master,[...loteDeOrigens,{...entrada('',a,90,52),storage:bau,coin:'gp'}])).rejects.toThrow(/moedas_insuficientes/);
 expect((await invDaCampanha(a)).coins.gp).toBe(3);
 expect((await invDaCampanha(bau)).coins.gp).toBe(9);
 await distribuir(master,loteDeOrigens);
 await distribuir(master,loteDeOrigens);
 expect((await invDaCampanha(a)).coins.gp).toBe(9);
 expect(await invDaCampanha(b)).toMatchObject({items:[{itemId:'shortsword',quantity:1},{itemId:'rope-hempen-50-feet',quantity:1,customName:'Corda azul'}],coins:{gp:8}});
 expect(await invDaCampanha(bau)).toMatchObject({items:[{id:'corda',quantity:2}],coins:{gp:6}});
 expect((await invDaCampanha(guia)).items).toEqual([]);
 const depois=await ler();
 const linhaLoot=(id:string)=>depois.atual!.loot!.find(l=>l.id===id)!;
 expect(linhaLoot('c:g1#1|espada')).toMatchObject({cd:15,entregue:1});
 expect(depois.atual?.criaturas.find(c=>c.id==='g1#1')?.resultadosObtencao).toEqual([17]);
 expect(restante(linhaLoot('c:g1#1|ouro'))).toBe(2);
 expect(restante(linhaLoot('c:g2#1|ouro'))).toBe(3);
 expect(linhaLoot('g|geral')).toMatchObject({quantidade:10,distribuida:9,entregue:9});
 // 0047: sem resultado que alcance a CD, o servidor recusa a entrega do tesouro condicionado
 await como(master,()=>db.query("update public.campaign_encounters set state=jsonb_set(state,'{encontros,0,atual,criaturas}',(select jsonb_agg(case when c->>'id'='g1#1' then c-'resultadosObtencao' else c end) from jsonb_array_elements(state#>'{encontros,0,atual,criaturas}') c)),version=version+1 where campaign_id=$1",[campanha]));
 await expect(rpc(master,'codex_loot_deliver',campanha,enc.id,'c:g1#1|espada',guia,1,null,op(60),(await linha()).version)).rejects.toThrow(/loot_nao_obtido/);
 expect(depois.recompensas).toEqual(original.recompensas);
 expect(depois.atual?.distribuicoes).toEqual([op(51)]);
 expect(linhaLoot(`s:${bau}|${op(49)}`)).toMatchObject({entregue:1,origem:{tipo:'recompensa',armazenamentoId:bau}});
 const encerrado=sincronizarComCombate(depois,feridos,true);
 expect(encerrado).toMatchObject({estado:'em_andamento',participantes:original.participantes,armazenamentos:[bau]});
 expect(encerrado.atual!.criaturas.every(c=>!c.noCombate)).toBe(true);
});
