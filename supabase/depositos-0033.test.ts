// Banco local descartável (PGlite): depósitos e comércio (0033).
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


const nova=(n:number)=>'00000000-0000-4000-8000-0000000002'+String(n).padStart(2,'0');
const inv=(id:string)=>rpc(master,'codex_holder',cid,id) as Promise<Inv>;
const trade=(who:string,de:string,para:string,item:string,q:number,preco:unknown,n:number)=>rpc(who,'codex_trade',cid,de,para,item,q,preco?JSON.stringify(preco):null,nova(n));
it('venda do estoque: item e dinheiro mudam juntos, sem repetir; jogador não opera nem lê',async()=>{
 const comprador=await rpc(master,'codex_save',cid,null,0,JSON.stringify({category:'npc',systemId:'dnd5e-2014',title:'Bruna',description:[],fields:{},sheet:[]})) as string;
 await rpc(master,'codex_npc_inventory_save',cid,comprador,0,'[]',JSON.stringify({gp:20}));
 const loja=await rpc(master,'codex_storage_save',cid,null,npc,'Balcão','estoque',local) as string;
 await rpc(master,'codex_storage_content',cid,loja,1,itens,'{}',JSON.stringify({b:{v:5,u:'gp'}}));
 await expect(trade(player,loja,comprador,'b',1,null,1)).rejects.toThrow(/sem_permissao/);
 await expect(rpc(player,'codex_holder',cid,loja)).rejects.toThrow(/sem_permissao/);
 expect(await como(player,async()=>(await db.query('select * from public.codex_storages')).rows)).toEqual([]);
 await expect(trade(master,loja,comprador,'b',2,{v:50,u:'gp'},2)).rejects.toThrow(/moedas_insuficientes/);
 expect((await inv(loja)).items).toHaveLength(2);
 await trade(master,loja,comprador,'b',2,{v:4,u:'gp'},3);
 await trade(master,loja,comprador,'b',2,{v:4,u:'gp'},3);   // repetida: não vende de novo
 expect((await inv(comprador)).coins.gp).toBe(12);
 expect((await inv(comprador)).items).toMatchObject([{itemId:'potion-of-healing',quantity:2,customName:'Frasco azul'}]);
 expect((await inv(loja)).items.find(i=>i.id==='b')!.quantity).toBe(1);
 expect((await inv(npc)).coins.gp).toBe(8);   // o dinheiro vai para o dono do estoque
 await expect(rpc(master,'codex_storage_remove',cid,loja)).rejects.toThrow(/deposito_com_conteudo/);
 // doação do exemplar inteiro mantém o id; moedas sem alteração
 await trade(master,loja,npc,'a',1,null,4);
 expect((await inv(npc)).items).toMatchObject([{id:'a',itemId:'longsword'}]);
});
it('troco: paga com outra moeda quando falta a do preço',async()=>{
 await rpc(master,'codex_npc_inventory_save',cid,npc,(await db.query<Inv>('select version from public.codex_npc_inventory where note_id=$1',[npc])).rows[0].version,itens,JSON.stringify({gp:2}));
 const outro=await rpc(master,'codex_save',cid,null,0,JSON.stringify({category:'npc',systemId:'dnd5e-2014',title:'Caio',description:[],fields:{},sheet:[]})) as string;
 await rpc(master,'codex_npc_inventory_save',cid,outro,0,'[]',JSON.stringify({gp:1}));
 await trade(master,npc,outro,'a',1,{v:5,u:'sp'},5);
 // desde a 0073 o troco sai em ouro, prata e cobre (electro e platina só se não houver outro jeito): 1 po - 5 pp = 5 pp
 expect((await inv(outro)).coins).toMatchObject({gp:0,sp:5});
 expect((await inv(npc)).coins).toMatchObject({gp:2,sp:5});
});

it('item criado pelo jogador (0052) passa por depósito e venda sem perder categoria, peso, valor e descrição',async()=>{
 const proprio={categoria:'tesouro',peso:0.1,valor:{v:5000,u:'gp'}};
 const de=await rpc(master,'codex_save',cid,null,0,JSON.stringify({category:'npc',systemId:'dnd5e-2014',title:'Dora',description:[],fields:{},sheet:[]})) as string;
 const para=await rpc(master,'codex_save',cid,null,0,JSON.stringify({category:'npc',systemId:'dnd5e-2014',title:'Elmo',description:[],fields:{},sheet:[]})) as string;
 await rpc(master,'codex_npc_inventory_save',cid,de,0,JSON.stringify([{id:'r',itemId:'background-trinket',quantity:3,customName:'Rubi',description:'Do baú',proprio}]),'{}');
 await trade(master,de,para,'r',2,null,30);
 expect((await inv(para)).items).toMatchObject([{itemId:'background-trinket',quantity:2,customName:'Rubi',description:'Do baú',proprio}]);
 await expect(rpc(master,'codex_npc_inventory_save',cid,de,2,JSON.stringify([{id:'x',itemId:'background-trinket',quantity:1,proprio:'texto'}]),'{}')).rejects.toThrow();
});

it('personalização do exemplar (0053): nome e descrição substituta acompanham a venda e a entrega pelo catálogo',async()=>{
 const m=String.fromCharCode(0x2063);
 const de=await rpc(master,'codex_save',cid,null,0,JSON.stringify({category:'npc',systemId:'dnd5e-2014',title:'Faro',description:[],fields:{},sheet:[]})) as string;
 await rpc(master,'codex_npc_inventory_save',cid,de,0,JSON.stringify([{id:'p',itemId:'dagger-1',baseItemId:'dagger',quantity:1,customName:'Presa da Serpente',description:m+'Lâmina curva'},{id:'n',itemId:'dagger',quantity:1,description:'nota comum'}]),'{}');
 const jogador=await rpc(master,'codex_save',cid,null,0,JSON.stringify({category:'npc',systemId:'dnd5e-2014',title:'Gil',description:[],fields:{},sheet:[]})) as string;
 await trade(master,de,jogador,'p',1,null,40);
 expect((await inv(jogador)).items).toMatchObject([{customName:'Presa da Serpente',description:m+'Lâmina curva',baseItemId:'dagger'}]);
 expect(await rpc(master,'codex_exemplar_custom_capability')).toBe(true);
});

it("sintonização por exemplar (0054): o mestre exige ou dispensa, o servidor respeita e o jogador não altera",async()=>{
  const real = { mode: "real" };
  const meta: string = JSON.stringify({ identidadePublica: { settings: { imageUrl: null, title: '', name: real, surname: real, race: real, characterClass: real, level: real, description: '' }, card: { imageUrl: null, title: '', name: 'x', surname: null, race: 'x', characterClass: 'x', level: '1', description: '' } } });
  const ficha=(await como(player,async()=>(await db.query<{character_id:string}>("select * from public.create_guided_character($1,'x',$2::jsonb,false,$3::jsonb)",[cid,meta,JSON.stringify({id:"p",name:"Nira",inventory:[]})])).rows[0])).character_id;
  await rpc(master,"codex_grant_item",cid,ficha,"dagger-1",1,JSON.stringify({identificado:"true",baseItemId:"dagger",sintonia:true}),op(60));
  type It={id:string;sintonia?:boolean;attuned?:boolean};
  const inventario=async()=>(await db.query<{draft:{inventory:It[]}}>("select draft from public.character_sheets where character_id=$1",[ficha])).rows[0].draft.inventory;
  const [adaga]=await inventario();
  expect(adaga.sintonia).toBe(true);
  await rpc(player,"codex_attune",ficha,adaga.id,true,op(61));
  expect((await inventario())[0].attuned).toBe(true);
  const gravar=(who:string,inv:unknown)=>como(who,()=>db.query("update public.character_sheets set draft=jsonb_set(draft,'{inventory}',$1::jsonb) where character_id=$2",[JSON.stringify(inv),ficha]));
  await expect(gravar(player,[{...(await inventario())[0],sintonia:false}])).rejects.toThrow(/item_nao_autorizado/);
  await gravar(master,[{...(await inventario())[0],sintonia:false}]);
  await rpc(player,"codex_attune",ficha,adaga.id,false,op(62));
  await expect(rpc(player,"codex_attune",ficha,adaga.id,true,op(63))).rejects.toThrow(/item_sem_sintonia/);
  expect(await rpc(master,"codex_item_props_capability")).toBe(true);
});

it("propriedades do exemplar e descrição longa (0054) passam por inventário de NPC e venda sem perder nem cortar",async()=>{
 const de=await rpc(master,"codex_save",cid,null,0,JSON.stringify({category:"npc",systemId:"dnd5e-2014",title:"Hera",description:[],fields:{},sheet:[]})) as string;
 const para=await rpc(master,"codex_save",cid,null,0,JSON.stringify({category:"npc",systemId:"dnd5e-2014",title:"Ivo",description:[],fields:{},sheet:[]})) as string;
 const longa="Linha um.\nLinha dois. ".repeat(400),extra={sintonia:true,raridade:"rare",efeitos:"+1 em salvaguardas",description:longa};
 await rpc(master,"codex_npc_inventory_save",cid,de,0,JSON.stringify([{id:"z",itemId:"background-trinket",quantity:1,customName:"Anel",...extra}]),"{}");
 await trade(master,de,para,"z",1,null,70);
 expect((await inv(para)).items).toMatchObject([extra]);
 await expect(rpc(master,"codex_npc_inventory_save",cid,de,2,JSON.stringify([{id:"x",itemId:"dagger",quantity:1,raridade:"epica"}]),"{}")).rejects.toThrow(/inventario_invalido/);
});
