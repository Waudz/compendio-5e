import {prepararModelo} from '../src/npc/modelosComerciais';
// Migração 0064 em PostgreSQL em memória (PGlite). Dados FICTÍCIOS; não é o Supabase hospedado.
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
 for(const f of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort()){
   const sql=readFileSync(join(dir,f),'utf8');
   try { await db.exec(sql); }
   catch (e) {
     const err=e as {message:string;position?:string};
     const pos=Number(err.position??0);
     throw Error(f+" · "+err.message+(pos ? " — "+sql.slice(Math.max(0,pos-65),pos+65) : ""),{cause:e});
   }
 }
 for(const [n,id] of Object.entries(U))await db.query('insert into auth.users(id,email)values($1,$2)',[id,n+'@example.test']);
 C=(await rpc(U.mestre,'create_campaign','Mesa de teste','')).rows[0].r as string;
 const invite=(await rpc(U.mestre,'create_invite',C,10,7)).rows[0].r;
 await rpc(U.ana,'join_campaign',invite);
},120000);
afterAll(async()=>{await db?.close();});

describe('compatibilidade comercial e recipientes 0064',()=>{
 it('recipiente sem vínculo aparece como candidato apenas ao mestre; só a seleção explícita vira oferta',async()=>{
  const npc=(await rpc(U.mestre,'codex_save',C,null,0,JSON.stringify({category:'npc',systemId:'dnd5e-2014',title:'Dono fictício',fields:{},sheet:[]}))).rows[0].r as string;
  const b=(await rpc(U.mestre,'codex_storage_save',C,null,null,'Balcão independente','deposito',null)).rows[0].r as string;
  await rpc(U.mestre,'codex_storage_content',C,b,1,JSON.stringify([item('avulso','dagger',2)]),'{}','{}');
  const c=(await rpc(U.mestre,'codex_comercio_salvar',C,null,0,'Comércio independente',[npc],null)).rows[0].r as string;
  const ler=async()=> (await rpc(U.mestre,'codex_comercio_inventarios',C,c)).rows[0].r as any[];
  expect((await ler()).find(o=>o.id===b).itens[0].oferta).toBeNull();
  expect((await rpc(U.ana,'codex_comercio_inventarios',C,c)).error).toBeDefined();
  expect((await rpc(U.mestre,'codex_comercio_ofertar',C,c,1,JSON.stringify([{origem:b,exemplar:'avulso',disponivel:true,valor:2,moeda:'gp'}]))).error).toBeUndefined();
  expect((await ler()).find(o=>o.id===b).itens[0].oferta).toBeTruthy();expect((await estado(b)).items).toEqual([item('avulso','dagger',2)]);
 });
 it('modelo em comércio existente não duplica itens, não sobrescreve preços e conserva moedas',async()=>{
  const d=await comercio([item('pao')],[],[{...servico,price:{v:77,u:'gp'}}]);let st=await estado(d);
  await rpc(U.mestre,'codex_storage_content',C,d,st.version,JSON.stringify(st.items),JSON.stringify({gp:7}),JSON.stringify({pao:{v:99,u:'cp'}}));
  const m=prepararModelo('estalagem',true,true,true);
  for(let vez=0;vez<2;vez++){st=await estado(d);const r=await rpc(U.mestre,'codex_commercial_import',C,d,st.version,JSON.stringify(m.items),JSON.stringify(m.prices),JSON.stringify(m.services),m.unlimited);expect(r.error).toBeUndefined();}
  st=await estado(d);expect(st.coins).toEqual({gp:7});expect((st as unknown as {prices:unknown}).prices).toEqual(expect.objectContaining({pao:{v:99,u:'cp'}}));expect(st.items.filter((x:any)=>x.itemId==='pao')).toHaveLength(1);
  expect(st.services.filter((x:any)=>x.catalogId==='acomodacao-modesta')).toMatchObject([{price:{v:77,u:'gp'}}]);
 });
 it('Balcão com 14 itens: escolher ofertas não copia estoque; modelos e serviços funcionam no mesmo comércio antigo',async()=>{
  const npc=(await rpc(U.mestre,'codex_save',C,null,0,JSON.stringify({category:'npc',systemId:'dnd5e-2014',title:'Rudgar fictício',fields:{},sheet:[]}))).rows[0].r as string;
  const local=(await rpc(U.mestre,'codex_save',C,null,0,JSON.stringify({category:'location',systemId:'dnd5e-2014',title:'Taberna fictícia',fields:{type:'Taverna'},sheet:[]}))).rows[0].r as string;
  const b=(await rpc(U.mestre,'codex_storage_save',C,null,npc,'Balcão de teste','deposito',local)).rows[0].r as string;
  const itens=Array.from({length:14},(_,i)=>item('linha-'+i,'dagger',3));await rpc(U.mestre,'codex_storage_content',C,b,1,JSON.stringify(itens),JSON.stringify({cp:20}),'{}');
  const c=(await rpc(U.mestre,'codex_comercio_salvar',C,null,0,'Taberna de teste',[npc,local],b)).rows[0].r as string;
  const origens=async()=> (await rpc(U.mestre,'codex_comercio_inventarios',C,c)).rows[0].r as any;
  let os=await origens();expect(os.find((o:any)=>o.id===b).itens).toHaveLength(14);expect(os.flatMap((o:any)=>o.itens).every((x:any)=>x.oferta===null)).toBe(true);
  expect((await rpc(U.mestre,'codex_comercio_ofertar',C,c,1,JSON.stringify([{origem:b,exemplar:'linha-0',disponivel:true,valor:7,moeda:'gp'}]))).error).toBeUndefined();
  const novo=(await rpc(U.mestre,'codex_comercio_preparar',C,c));expect(novo.error).toBeUndefined();const storage=novo.rows[0].r as string;
  expect((await rpc(U.mestre,'codex_comercio_preparar',C,c)).rows[0].r).toBe(storage);
  const m=prepararModelo('estalagem',true,true,true),st=await estado(storage);
  expect((await rpc(U.mestre,'codex_commercial_import',C,storage,st.version,JSON.stringify(m.items),JSON.stringify(m.prices),JSON.stringify(m.services),m.unlimited)).error).toBeUndefined();
  expect((await estado(b)).items).toEqual(itens);os=await origens();expect(os.find((o:any)=>o.id===b).itens.filter((x:any)=>x.oferta)).toHaveLength(1);
  const cerveja=os.flatMap((o:any)=>o.itens).find((x:any)=>x.exemplar.itemId==='cerveja-caneca');expect(cerveja.unlimited).toBe(true);
  const comprador=await personagem('Cliente de teste',{cp:50}),versao=(await db.query<{version:number}>('select version from private_ficha.comercios where id=$1',[c])).rows[0].version;
  const op=randomUUID(),venda=()=>rpc(U.mestre,'codex_comercio_vender',C,c,versao,comprador,JSON.stringify([{oferta:cerveja.oferta,quantidade:3,valor:4,moeda:'cp'}]),true,op);
  expect((await venda()).error).toBeUndefined();expect((await venda()).error).toBeUndefined();expect((await carteira(comprador)).currency.cp).toBe(38);expect((await estado(b)).coins.cp).toBe(32);
  expect((await origens()).flatMap((o:any)=>o.itens).find((x:any)=>x.oferta===cerveja.oferta).exemplar.quantity).toBe(1);
 });
 it('exclusão confirmada exige versão e mestre; remove vínculos de encontro sem excluir NPC/local',async()=>{
  const id=await comercio([item('pao')],[],[servico]);const st=await estado(id);
  await db.query('insert into public.campaign_encounters(campaign_id,state,version) values($1,$2,1)',[C,JSON.stringify({encontros:[{id:'e',nome:'Encontro',participantes:[],armazenamentos:[id]}]})]);
  expect((await rpc(U.ana,'codex_storage_delete',C,id,st.version)).error).toBeDefined();expect((await rpc(U.mestre,'codex_storage_delete',C,id,st.version-1)).error).toBeDefined();
  expect((await rpc(U.mestre,'codex_storage_delete',C,id,st.version)).error).toBeUndefined();expect(await estado(id)).toBeUndefined();
  const enc=(await db.query<{state:{encontros:{armazenamentos:string[]}[]}}>('select state from public.campaign_encounters where campaign_id=$1',[C])).rows[0].state;expect(enc.encontros[0].armazenamentos).toEqual([]);
 });
 it('moedas desabilitadas: preserva saldos antigos, bloqueia transferências e novos preços; troco usa apenas moedas ativas',async()=>{
  const d=await comercio(),cliente=await personagem('Saldo antigo',{cp:500,pp:9}),alvo=await personagem('Destino',{});let st=await estado(d);
  await rpc(U.mestre,'codex_storage_content',C,d,st.version,'[]',JSON.stringify({ep:4,pp:3}),'{}');
  await db.query("update public.campaigns set enabled_coins=array['cp','sp','gp'] where id=$1",[C]);
  try{
   st=await estado(d);expect((await rpc(U.mestre,'codex_storage_image',C,d,null)).error).toBeUndefined();expect((await estado(d)).coins).toEqual({ep:4,pp:3});
   expect((await rpc(U.mestre,'codex_storage_content',C,d,st.version,'[]',JSON.stringify({ep:5,pp:3}),'{}')).error).toContain('moeda_desabilitada');
   expect((await rpc(U.mestre,'codex_transfer_all',C,cliente,alvo,'[]',JSON.stringify({pp:1}),randomUUID())).error).toContain('moeda_desabilitada');
   expect((await carteira(cliente)).currency.pp).toBe(9);expect((await carteira(alvo)).currency.pp??0).toBe(0);
   expect((await rpc(U.mestre,'codex_commercial_content',C,d,st.version,JSON.stringify([{...servico,price:{v:1,u:'ep'}}]),[])).error).toContain('moeda_desabilitada');
   const encontro=(await db.query<{state:unknown}>('select state from public.campaign_encounters where campaign_id=$1',[C])).rows[0].state;
   await expect(db.query('update public.campaign_encounters set state=$2,version=version+1 where campaign_id=$1',[C,JSON.stringify({encontros:[{id:'bloqueado',loot:[{id:'ep',moeda:'ep',quantidade:1}]}]})])).rejects.toThrow('moeda_desabilitada');
   expect((await db.query<{state:unknown}>('select state from public.campaign_encounters where campaign_id=$1',[C])).rows[0].state).toEqual(encontro);
   expect((await cobrar(d,st.version,[{character:cliente,quantity:1}])).error).toBeUndefined();
   expect((await carteira(cliente)).currency.pp).toBe(9);expect((await estado(d)).coins).toMatchObject({ep:4,pp:3,sp:5});
  }finally{await db.query("update public.campaigns set enabled_coins=array['cp','sp','ep','gp','pp'] where id=$1",[C]);}
 });

 it('permite materializar moedas antigas na execução do encontro, mas impede alteração e distribuição desabilitadas',async()=>{
  const mesa=(await rpc(U.mestre,'create_campaign','Moedas antigas','')).rows[0].r as string;
  const preparado={id:'e-antigo',nome:'Antigo',participantes:[{id:'p',nome:'Criatura antiga',quantidade:1,pv:1,loot:[{id:'ep',moeda:'ep',quantidade:3}]}]};
  await db.query('insert into public.campaign_encounters(campaign_id,state,version)values($1,$2,1)',[mesa,JSON.stringify({encontros:[preparado]})]);
  await db.query("update public.campaigns set enabled_coins=array['cp','sp','gp'] where id=$1",[mesa]);
  const linha={id:'c:p#1|ep',lootId:'ep',origem:{tipo:'criatura',criaturaId:'p#1'},moeda:'ep',quantidade:3,coletada:0,distribuida:0};
  const iniciado={encontros:[{...preparado,atual:{loot:[linha]}}]};
  await db.query('update public.campaign_encounters set state=$2,version=version+1 where campaign_id=$1',[mesa,JSON.stringify(iniciado)]);
  const mudar=(diff:object)=>db.query('update public.campaign_encounters set state=$2,version=version+1 where campaign_id=$1',[mesa,JSON.stringify({encontros:[{...preparado,atual:{loot:[{...linha,...diff}]}}]})]);
  await expect(mudar({quantidade:4})).rejects.toThrow('moeda_desabilitada');await expect(mudar({coletada:1,distribuida:1})).rejects.toThrow('moeda_desabilitada');
  expect((await db.query<{state:unknown}>('select state from public.campaign_encounters where campaign_id=$1',[mesa])).rows[0].state).toEqual(iniciado);
 });

it('0066 entrega estoque ilimitado sem cobrança uma vez e preserva a aparência anterior', async () => {
  const origem = await comercio([{ ...item('pao'), customName: 'Pão de centeio', description: '\u2063Da fornada de domingo' }], ['pao']);
  const destino = await personagem('Cliente da feira', { cp: 50 });
  const operacao = randomUUID();
  const entregar = (uid: string) => rpc(uid, 'codex_trade', C, origem, destino, 'pao', 3, null, operacao);
  expect((await entregar(U.ana)).error).toBeDefined();
  expect((await entregar(U.mestre)).error).toBeUndefined();
  expect((await entregar(U.mestre)).error).toBeUndefined();
  const st = await estado(origem);
  expect(st.items).toMatchObject([{ quantity: 1, customName: 'Pão de centeio' }]);
  expect((await rpc(U.mestre, 'codex_storage_content', C, origem, st.version,
    JSON.stringify([{ ...item('pao'), customName: 'Pão de trigo' }]), '{}', '{}')).error).toBeUndefined();
  const resultado = await carteira(destino);
  expect(resultado.currency.cp).toBe(50);
  expect(resultado.inventory).toMatchObject([{ itemId: 'pao', quantity: 3, customName: 'Pão de centeio', description: '\u2063Da fornada de domingo' }]);
});

it('0066 reverte a entrega coletiva inteira se faltar estoque e permite repetir sem duplicar', async () => {
  const origem = await comercio([item('pao', 'pao', 3)]);
  const ana = await personagem('Primeiro destino', { cp: 30 });
  const caio = await personagem('Segundo destino', { cp: 40 });
  const versao = (await estado(origem)).version;
  const operacao = randomUUID();
  const entregar = (uid: string, segunda: number) => rpc(uid, 'codex_entrega_comercial_lote', C, null, origem, versao,
    JSON.stringify([{ item: 'pao', destino: ana, quantidade: 2 }, { item: 'pao', destino: caio, quantidade: segunda }]), operacao);
  expect((await entregar(U.ana, 1)).error).toBeDefined();
  expect((await entregar(U.mestre, 2)).error).toBeDefined();
  expect((await carteira(ana)).inventory).toHaveLength(0);
  expect((await carteira(caio)).inventory).toHaveLength(0);
  expect((await estado(origem)).items).toMatchObject([{ quantity: 3 }]);
  expect((await entregar(U.mestre, 1)).error).toBeUndefined();
  expect((await entregar(U.mestre, 1)).error).toBeUndefined();
  expect((await carteira(ana)).inventory).toMatchObject([{ quantity: 2 }]);
  expect((await carteira(caio)).inventory).toMatchObject([{ quantity: 1 }]);
  expect((await carteira(ana)).currency.cp).toBe(30);
  expect((await carteira(caio)).currency.cp).toBe(40);
  expect((await estado(origem)).items).toMatchObject([{ id: 'pao', quantity: 0 }]);   // 0094: a venda que zera mantém a linha como "Sem estoque"
});

it('0066 cobra um pagador que não recebe os produtos', async () => {
  const origem = await comercio([item('pao', 'pao', 2)]);
  const recebe = await personagem('Destinatário sem cobrança', { cp: 0 });
  const paga = await personagem('Pagador sem entrega', { cp: 15 });
  const versao = (await estado(origem)).version;
  const op = randomUUID();
  const r = await rpc(U.mestre, 'codex_entrega_comercial_lote', C, null, origem, versao,
    JSON.stringify([{ item: 'pao', destino: recebe, quantidade: 2 }]), op,
    JSON.stringify([{ pagador: paga, valor: 8, moeda: 'cp' }]));
  expect(r.error).toBeUndefined();
  expect((await carteira(recebe)).inventory).toMatchObject([{ quantity: 2 }]);
  expect((await carteira(recebe)).currency.cp).toBe(0);
  expect((await carteira(paga)).inventory).toHaveLength(0);
  expect((await carteira(paga)).currency.cp).toBe(7);
  expect((await estado(origem)).coins.cp).toBe(8);
});

it('0066 consome alimento do estoque, entrega refeição para levar e não cria item de hospedagem', async () => {
  const d = await comercio([item('pao','pao',2)], [], [servico, {
    id:'refeicao',catalogId:'refeicao-modesta',name:'Sopa de legumes',category:'Refeição',unit:'Unidade',price:{v:3,u:'sp'},
  }]);
  const destino = await personagem('Cliente da sopa', { sp: 20 });
  const r = await rpc(U.mestre,'codex_entrega_comercial_lote', C, null, d, (await estado(d)).version,
    JSON.stringify([
      { item:'pao', destino, quantidade:1, tipo:'consumo' },
      { item:'refeicao', destino, quantidade:1, tipo:'levar' },
      { item:'dormir', destino, quantidade:1, tipo:'servico' },
    ]),randomUUID());
  expect(r.error).toBeUndefined();
  expect((await estado(d)).items).toMatchObject([{itemId:'pao',quantity:1}]);
  expect((await carteira(destino)).inventory).toEqual([
    expect.objectContaining({itemId:'refeicao-modesta',quantity:1,customName:'Sopa de legumes'}),
  ]);
  expect((await carteira(destino)).currency.sp).toBe(20);
});

it('0066 importa duas aparências do mesmo item com preços independentes', async () => {
  const d = await comercio();
  const items = [{...item('um'),customName:'Pão de trigo'},{...item('dois'),customName:'Pão de centeio'}];
  const preços = {um:{v:2,u:'cp'},dois:{v:4,u:'cp'}};
  for (let i=0;i<2;i++) {
    const r = await rpc(U.mestre,'codex_commercial_import',C,d,(await estado(d)).version,
      JSON.stringify(items),JSON.stringify(preços),'[]',[]);
    expect(r.error).toBeUndefined();
  }
  expect((await estado(d)).items).toMatchObject(items);
  expect(await estado(d)).toMatchObject({prices:preços});
});

 it('rollback suspende as novas operações sem remover estoque, serviços, preços ou proteções monetárias',async()=>{
  const d=await comercio([item('rollback')]),antes=await estado(d);
  await db.exec(readFileSync(join(dir,'../rollback/0064_fluxo_comercial_recipientes_down.sql'),'utf8'));
  expect(await estado(d)).toEqual(antes);
  expect((await as(U.mestre,'select public.codex_commercial_v2_capability()')).error).toContain('permission denied');
  const grants=(await db.query<{p:boolean}>("select has_function_privilege('authenticated','public.codex_storage_delete(uuid,uuid,integer)','execute') as p")).rows[0].p;expect(grants).toBe(false);
 });
});

it("0067 dá troco sem reconverter a carteira e preserva moedas desabilitadas", async () => {
  const campanha = (await rpc(U.mestre, "create_campaign", "Troco", "")).rows[0].r;
  const ativas = (moedas: string[]) => db.query("update public.campaigns set enabled_coins=$2 where id=$1", [campanha, moedas]);
  const pagar = async (saldo: object, valor: number, moeda: string) =>
    (await db.query<{ saldo: Record<string, number> }>("select private_ficha.pagar_na_campanha($1,$2::jsonb,$3,$4) as saldo", [campanha, JSON.stringify(saldo), valor, moeda])).rows[0].saldo;
  await ativas(["cp", "sp", "gp"]);
  expect(await pagar({ gp: 10, ep: 2 }, 1, "cp")).toEqual({ gp: 9, ep: 2, sp: 9, cp: 9 });
  expect(await pagar({ gp: 10, sp: 9, cp: 2 }, 92, "cp")).toEqual({ gp: 10, sp: 0, cp: 0 });
  await ativas(["cp", "gp"]);
  expect(await pagar({ gp: 10, sp: 8 }, 1, "cp")).toEqual({ gp: 9, sp: 8, cp: 99 });
  await expect(pagar({ gp: 0, sp: 8 }, 1, "cp")).rejects.toThrow("moedas_insuficientes");
});
