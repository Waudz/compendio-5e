import {prepararModelo} from '../src/npc/modelosComerciais';
// Migração 0075 (histórico consolidado e variação por linha) em PostgreSQL em memória (PGlite). Dados FICTÍCIOS; não é o Supabase hospedado.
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



type Mov={alvo_tipo:string;alvo_nome:string;origem:string;texto:string;tipo:string;chave:string;delta:number;antes:number;depois:number;item:Record<string,unknown>|null;ator:string|null};
const movs=async(uid:string,alvo?:string)=>{const r=await as(uid,'select * from public.codex_movimentacoes where campaign_id=$1'+(alvo?' and alvo_id=$2':'')+' order by id',alvo?[C,alvo]:[C]);if(r.error)throw Error(r.error);return r.rows as unknown as Mov[];};

describe('0075: histórico consolidado e variação por linha', () => {
 it('uma venda registra compra na ficha e venda no estoque, com antes e depois e quem fez', async () => {
  await db.query("update public.campaigns set enabled_coins=$2 where id=$1", [C, ['cp','sp','ep','gp','pp']]);
  const origem = await comercio([item('pao', 'pao', 3)]);
  const aldric = await personagem('Aldric', { gp: 2 });
  const r = await rpc(U.mestre, 'codex_entrega_comercial_lote', C, null, origem, (await estado(origem)).version,
    JSON.stringify([{ item: 'pao', destino: aldric, quantidade: 2 }]), randomUUID(), JSON.stringify([{ pagador: aldric, valor: 5, moeda: 'sp' }]));
  expect(r.error).toBeUndefined();
  const daFicha = await movs(U.mestre, aldric);
  expect(daFicha.filter(m=>m.tipo==='moeda').map(m=>[m.chave,m.antes,m.depois,m.origem])).toEqual(expect.arrayContaining([['gp',2,1,'compra'],['sp',0,5,'compra']]));
  const pao = daFicha.find(m=>m.tipo==='item');
  expect(pao).toMatchObject({ origem:'compra', delta:2, antes:0, depois:2, alvo_nome:'Aldric', ator:U.mestre });
  expect(pao!.item).toMatchObject({ itemId:'pao' }); expect(pao!.item).not.toHaveProperty('quantity');
  const doEstoque = await movs(U.mestre, origem);
  expect(doEstoque.find(m=>m.tipo==='item'&&m.delta<0)).toMatchObject({ origem:'venda', delta:-2, antes:3, depois:1, alvo_tipo:'recipiente' });
  expect(doEstoque.find(m=>m.tipo==='moeda'&&m.chave==='sp')).toMatchObject({ origem:'venda', delta:5 });
 });

 it('o jogador vê só as próprias fichas; o mestre vê tudo; ninguém escreve na tabela', async () => {
  const minha = await personagem('Brina', { gp: 1 });
  await rpc(U.mestre, 'codex_save', C, null, 0, JSON.stringify({category:'npc',systemId:'dnd5e-2014',title:'Npc',fields:{},sheet:[]}));
  const ana = await movs(U.ana);
  expect(ana.length).toBeGreaterThan(0);
  expect(ana.every(m=>m.alvo_tipo==='ficha')).toBe(true);
  expect((await movs(U.caio)).length).toBe(0);
  expect((await movs(U.mestre)).some(m=>m.alvo_tipo==='recipiente')).toBe(true);
  const escrever = await as(U.mestre, "insert into public.codex_movimentacoes(campaign_id,alvo_tipo,alvo_id,origem,tipo,chave,delta,antes,depois) values($1,'ficha',$2,'ajuste','moeda','gp',1,0,1)", [C, minha]);
  expect(escrever.error).toBeDefined();
  const apagar = await as(U.mestre, 'delete from public.codex_movimentacoes where campaign_id=$1', [C]);
  expect(apagar.error).toBeDefined(); expect((await movs(U.mestre)).length).toBeGreaterThan(0);
 });

 it('ajustes de moeda ficam sempre gravados, um por toque, mesmo voltando ao valor inicial', async () => {
  const id = await personagem('Corvo', { gp: 10 });
  const ajustar = async (gp: number) => { const r = await as(U.ana, "update public.character_sheets set draft=jsonb_set(draft,'{currency,gp}',to_jsonb($2::int)) where character_id=$1", [id, gp]); if (r.error) throw Error(r.error); };
  await ajustar(9); await ajustar(8); await ajustar(7);
  let gp = (await movs(U.ana, id)).filter(m=>m.chave==='gp');
  expect(gp).toHaveLength(3); expect(gp.every(m=>m.origem==='ajuste'&&m.ator===U.ana)).toBe(true);
  await ajustar(10);
  gp = (await movs(U.ana, id)).filter(m=>m.chave==='gp');
  expect(gp).toHaveLength(4); expect(gp.map(m=>m.delta).reduce((a,b)=>a+b,0)).toBe(0);
 });

 it('variação por linha: o exemplar entregue leva nome, descrição e imagem da variação, sem mudar o estoque de origem', async () => {
  const origem = await comercio([item('pao', 'pao', 3)]);
  const dalia = await personagem('Dália', { gp: 0 });
  const aparencia = { customName: 'Pão de centeio', description: '⁣Massa escura.' };
  const r = await rpc(U.mestre, 'codex_entrega_comercial_lote', C, null, origem, (await estado(origem)).version,
    JSON.stringify([{ item: 'pao', destino: dalia, quantidade: 1, aparencia }, { item: 'pao', destino: dalia, quantidade: 1 }]), randomUUID(), '[]');
  expect(r.error).toBeUndefined();
  const inv = (await carteira(dalia)).inventory as unknown as Record<string, unknown>[];
  expect(inv).toHaveLength(2);
  expect(inv.find(i=>i.customName==='Pão de centeio')).toMatchObject({ itemId:'pao', quantity:1, description:'⁣Massa escura.' });
  expect(inv.filter(i=>!i.customName)).toHaveLength(1);
  const estoque = (await estado(origem)).items as Record<string, unknown>[];
  expect(estoque[0]).toMatchObject({ quantity: 1 }); expect(estoque[0]).not.toHaveProperty('customName');
  // campos fora da lista e serviços sem item físico continuam recusados
  const ruim = await rpc(U.mestre, 'codex_entrega_comercial_lote', C, null, origem, (await estado(origem)).version,
    JSON.stringify([{ item: 'pao', destino: dalia, quantidade: 1, aparencia: { raridade: 'lendário' } }]), randomUUID(), '[]');
  expect(ruim.error).toContain('operacao_invalida');
  expect((await as(U.ana, 'select public.codex_comercio_0075_capability() as r')).rows[0].r).toBe(true);
 });

 it('levar uma refeição com variação cria o consumível com o nome escolhido', async () => {
  const refeicao={id:'jantar',catalogId:'refeicao-modesta',name:'Refeição modesta',category:'Comida',unit:'Refeição',price:{v:3,u:'sp'}};
  const origem = await comercio([], [], [refeicao]);
  const eli = await personagem('Eli', { gp: 0 });
  const r = await rpc(U.mestre, 'codex_entrega_comercial_lote', C, null, origem, (await estado(origem)).version,
    JSON.stringify([{ item: 'jantar', destino: eli, quantidade: 2, tipo: 'levar', aparencia: { customName: 'Ensopado de coelho' } }]), randomUUID(), '[]');
  expect(r.error).toBeUndefined();
  const inv = (await carteira(eli)).inventory as unknown as Record<string, unknown>[];
  expect(inv[0]).toMatchObject({ itemId:'refeicao-modesta', quantity:2, customName:'Ensopado de coelho' });
  expect((await movs(U.mestre, eli)).find(m=>m.tipo==='item')).toMatchObject({ origem:'compra', delta:2 });
 });

 it('rollback apaga a tabela e os gatilhos e volta à entrega da 0073, sem mexer nas fichas', async () => {
  const antes = (await db.query('select count(*)::int as n from public.character_sheets')).rows[0];
  await db.exec(readFileSync(join(dir, '../rollback/0075_historico_e_variacao_down.sql'), 'utf8'));
  expect((await db.query("select to_regclass('public.codex_movimentacoes') as t")).rows[0].t).toBeNull();
  expect((await db.query('select count(*)::int as n from public.character_sheets')).rows[0]).toEqual(antes);
  const id = await personagem('Fim', { gp: 1 });
  const r = await as(U.ana, "update public.character_sheets set draft=jsonb_set(draft,'{currency,gp}','2') where character_id=$1", [id]);
  expect(r.error).toBeUndefined();
  expect((await as(U.mestre, 'select public.codex_comercio_0075_capability()')).error).toBeDefined();
 });
});
