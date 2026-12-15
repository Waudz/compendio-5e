// Migração 0061 (PROPOSTA) em PostgreSQL em memória (PGlite). Dados FICTÍCIOS; não é o Supabase hospedado.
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
describe('serviços e estoque ilimitado 0063',()=>{
 it('NPC e local acessam o mesmo recipiente e o responsável recebe as moedas; jogador não lê o comércio',async()=>{
  const npc=(await rpc(U.mestre,'codex_save',C,null,0,JSON.stringify({category:'npc',systemId:'dnd5e-2014',title:'Estalajadeiro',fields:{},sheet:[]}))).rows[0].r as string;
  const local=(await rpc(U.mestre,'codex_save',C,null,0,JSON.stringify({category:'location',systemId:'dnd5e-2014',title:'Estalagem',fields:{type:'Hospedaria'},sheet:[]}))).rows[0].r as string;
  const r=await as(U.mestre,'select public.codex_commercial_create($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7::jsonb,$8::text[],null) as r',[C,npc,'Loja',local,'[]','{}',JSON.stringify([servico]),[]]);expect(r.error).toBeUndefined();const id=r.rows[0].r as string;
  const cliente=await personagem('Hóspede',{sp:10});expect((await cobrar(id,(await estado(id)).version,[{character:cliente,quantity:1}])).error).toBeUndefined();
  expect(((await rpc(U.mestre,'codex_holder',C,npc)).rows[0].r as {coins:{sp:number}}).coins.sp).toBe(5);
  expect((await estado(id)).coins).toEqual({});
  const [porNpc,porLocal]=await Promise.all([db.query('select id from public.codex_storages where note_id=$1',[npc]),db.query('select id from public.codex_storages where location_id=$1',[local])]);expect(porNpc.rows).toEqual(porLocal.rows);
  expect((await as(U.ana,'select * from public.codex_storages where id=$1',[id])).rows).toEqual([]);
 });
 it('cadastro, edição e remoção compartilham a mesma fonte sem alterar o catálogo',async()=>{
  const d=await comercio();const antes=await estado(d);expect(antes.services).toEqual([servico]);
  expect((await rpc(U.mestre,'codex_commercial_content',C,d,antes.version,JSON.stringify([{...servico,price:{v:1,u:'gp'}}]),[])).error).toBeUndefined();
  expect((await estado(d)).services).toMatchObject([{price:{v:1,u:'gp'}}]);expect(servico.price).toEqual({v:5,u:'sp'});
  const atual=await estado(d);expect((await rpc(U.mestre,'codex_commercial_content',C,d,atual.version,'[]',[])).error).toBeUndefined();
  expect((await estado(d)).services).toEqual([]);
 });
 it('cobrança coletiva e individual são atômicas e não geram itens; repetir não cobra de novo',async()=>{
  const d=await comercio(),a=await personagem('Ana',{sp:20}),b=await personagem('Bia',{sp:20});
  const op=randomUUID(),v=(await estado(d)).version,linhas=[{character:a,quantity:2},{character:b,quantity:1}];
  expect((await cobrar(d,v,linhas,op)).error).toBeUndefined();
  expect((await carteira(a)).currency.sp).toBe(10);expect((await carteira(b)).currency.sp).toBe(15);expect((await estado(d)).coins.sp).toBe(15);
  expect((await carteira(a)).inventory).toEqual([]);expect((await cobrar(d,v,linhas,op)).error).toBeUndefined();expect((await estado(d)).coins.sp).toBe(15);
  expect((await cobrar(d,(await estado(d)).version,[{character:b,quantity:1}])).error).toBeUndefined();expect((await estado(d)).coins.sp).toBe(20);
 });
 it('saldo insuficiente em qualquer personagem desfaz toda a cobrança e libera a chave para nova tentativa',async()=>{
  const d=await comercio(),a=await personagem('Rico',{sp:10}),b=await personagem('Pobre',{}),op=randomUUID();const v=(await estado(d)).version;
  const r=await cobrar(d,v,[{character:a,quantity:1},{character:b,quantity:1}],op);expect(r.error).toBeDefined();
  expect((await carteira(a)).currency.sp).toBe(10);expect((await estado(d)).coins).toEqual({});expect((await estado(d)).version).toBe(v);
  expect((await cobrar(d,v,[{character:a,quantity:1}],op)).error).toBeUndefined();
 });
 it('venda ilimitada preserva o estoque e entrega a quantidade; sem cobrança (0066) também pela transferência; nunca sai como tesouro (0069)',async()=>{
  const d=await comercio([item('pao')],['pao']),a=await personagem('Comprador',{cp:50});
  const op=randomUUID();expect((await rpc(U.mestre,'codex_trade',C,d,a,'pao',5,JSON.stringify({v:2,u:'cp'}),op)).error).toBeUndefined();
  expect((await estado(d)).items).toMatchObject([{quantity:1}]);expect((await carteira(a)).currency.cp).toBe(40);expect((await carteira(a)).inventory).toMatchObject([{itemId:'pao',quantity:5}]);
  expect((await carteira(a)).inventory[0].id).not.toBe('pao');
  // desde a 0066 o mestre pode entregar mercadoria ilimitada sem cobrança pela venda direta: não cobra, entrega e o estoque continua
  expect((await rpc(U.mestre,'codex_trade',C,d,a,'pao',1,null,randomUUID())).error).toBeUndefined();
  expect((await rpc(U.mestre,'codex_trade',C,d,a,'pao',1,JSON.stringify({v:0,u:'cp'}),randomUUID())).error).toBeUndefined();
  expect((await carteira(a)).currency.cp).toBe(40);expect((await estado(d)).items).toMatchObject([{quantity:1}]);
  await db.query('insert into public.campaign_encounters(campaign_id,state,version) values($1,$2,1)',[C,JSON.stringify({encontros:[{id:'encontro',nome:'Teste',participantes:[],recompensas:[],atual:{criaturas:[],loot:[]}}]})]);
  expect((await rpc(U.mestre,'codex_storage_loot_collect',C,d,'pao',null,1,randomUUID(),'encontro',1,'Pão')).error).toContain('ilimitado_exige_venda');expect((await estado(d)).unlimited).toEqual(['pao']);
  expect((await rpc(U.mestre,'codex_transfer_all',C,d,a,JSON.stringify([{item:'pao',quantity:1}]),null,randomUUID())).error).toBeUndefined();
  expect((await rpc(U.mestre,'codex_trade_batch',C,d,a,JSON.stringify([{item:'pao',quantity:1,price:{v:2,u:'cp'}}]),true,randomUUID())).error).toBeUndefined();
  expect((await carteira(a)).currency.cp).toBe(38);expect((await estado(d)).items).toMatchObject([{quantity:1}]);
 });
 it('estoque limitado continua diminuindo e antigos comércios não são preenchidos',async()=>{
  const d=(await rpc(U.mestre,'codex_storage_save',C,null,null,'Legado','estoque',null)).rows[0].r as string;
  expect((await estado(d)).services).toEqual([]);expect((await estado(d)).unlimited).toEqual([]);
  expect((await rpc(U.mestre,'codex_storage_content',C,d,1,JSON.stringify([item('finito','dagger',3)]),'{}','{}')).error).toBeUndefined();
  const a=await personagem('Outro',{gp:5});expect((await rpc(U.mestre,'codex_trade',C,d,a,'finito',2,JSON.stringify({v:1,u:'gp'}),randomUUID())).error).toBeUndefined();expect((await estado(d)).items).toMatchObject([{quantity:1}]);
 });
 it('permissões, saldo, serviço removido, versão, duplicatas e JSON malformado são validados no servidor',async()=>{
  const d=await comercio(),a=await personagem('Cliente',{gp:10}),v=(await estado(d)).version;
  for(const uid of [null,U.ana,U.fora])expect((await cobrar(d,v,[{character:a,quantity:1}],randomUUID(),uid)).error).toBeDefined();
  expect((await cobrar(d,v,[{character:a,quantity:1},{character:a,quantity:1}])).error).toBeDefined();
  expect((await cobrar(d,v+1,[{character:a,quantity:1}])).error).toBeDefined();
  expect((await rpc(U.ana,'codex_commercial_content',C,d,v,'[]',[])).error).toBeDefined();
  expect((await rpc(U.mestre,'codex_commercial_content',C,d,v,JSON.stringify([{...servico,price:{v:-1,u:'gp'}}]),[])).error).toContain('servicos_invalidos');
  expect((await rpc(U.mestre,'codex_commercial_content',C,d,v,JSON.stringify([servico,servico]),[])).error).toContain('servicos_invalidos');
  await rpc(U.mestre,'codex_commercial_content',C,d,v,'[]',[]);
  expect((await cobrar(d,(await estado(d)).version,[{character:a,quantity:1}])).error).toContain('servico_indisponivel');
 });
 it('itens mágicos e especiais não podem ser ilimitados; criação inválida não deixa resíduos',async()=>{
  const antes=(await db.query<{n:number}>('select count(*)::int n from public.codex_storages')).rows[0].n;
  await expect(comercio([item('p','potion-of-healing')],['p'])).rejects.toThrow('ilimitado_somente_mundano');
  await expect(comercio([{...item('p','dagger'),raridade:'rare'}],['p'])).rejects.toThrow('ilimitado_somente_mundano');
  await expect(comercio([],[],[{...servico,unit:''}])).rejects.toThrow('servicos_invalidos');
  expect((await db.query<{n:number}>('select count(*)::int n from public.codex_storages')).rows[0].n).toBe(antes);
 });
 it('rollback desativa novas escritas sem apagar serviços, estoque ou valores',async()=>{
  const id=await comercio([item('pao')],['pao']);const antes=await estado(id);
  await db.exec(readFileSync(join(__dirname,'rollback','0063_servicos_estoque_ilimitado_down.sql'),'utf8'));
  expect(await estado(id)).toEqual(antes);
  expect((await rpc(U.mestre,'codex_commercial_content',C,id,antes.version,'[]',[])).error).toBeDefined();
  // a entrega sem cobrança é regra da 0066, que o rollback da 0063 não desfaz; o estoque ilimitado continua intacto
  const a=await personagem('Depois do rollback',{gp:1});
  expect((await rpc(U.mestre,'codex_trade',C,id,a,'pao',1,null,randomUUID())).error).toBeUndefined();
  expect((await carteira(a)).currency.gp).toBe(1);expect((await estado(id)).items).toEqual(antes.items);
 });
});
