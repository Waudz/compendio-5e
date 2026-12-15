import {prepararModelo} from '../src/npc/modelosComerciais';
// Migração 0073 (sobre 0064/0066/0067) em PostgreSQL em memória (PGlite). Dados FICTÍCIOS; não é o Supabase hospedado.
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


describe('comércio 0073: troco sem electro, NPC pagador e histórico', () => {
 it('troco sai em ouro, prata e cobre mesmo com electro e platina ativos; o valor total não muda', async () => {
  const pagar = async (saldo: object, valor: number, moeda: string) =>
    (await db.query<{ saldo: Record<string, number> }>("select private_ficha.pagar_na_campanha($1,$2::jsonb,$3,$4) as saldo", [C, JSON.stringify(saldo), valor, moeda])).rows[0].saldo;
  await db.query("update public.campaigns set enabled_coins=$2 where id=$1", [C, ['cp','sp','ep','gp','pp']]);
  expect(await pagar({ gp: 50 }, 5, 'sp')).toEqual({ gp: 49, sp: 5 });
  expect(await pagar({ gp: 1 }, 1, 'cp')).toEqual({ gp: 0, sp: 9, cp: 9 });
  expect(await pagar({ pp: 1 }, 1, 'cp')).toEqual({ pp: 0, gp: 9, sp: 9, cp: 9 });
  // só electro e platina ativos para o troco: aí não há outro jeito
  await db.query("update public.campaigns set enabled_coins=$2 where id=$1", [C, ['ep','pp']]);
  expect(await pagar({ pp: 1 }, 1, 'ep')).toEqual({ pp: 0, ep: 19 });
  await db.query("update public.campaigns set enabled_coins=$2 where id=$1", [C, ['cp','sp','gp']]);
  await expect(pagar({ cp: 5 }, 1, 'gp')).rejects.toThrow('moedas_insuficientes');
 });

 it('um NPC acompanhante paga a compra de um personagem e a ficha de quem paga registra a saída', async () => {
  await db.query("update public.campaigns set enabled_coins=$2 where id=$1", [C, ['cp','sp','ep','gp','pp']]);
  const origem = await comercio([item('pao', 'pao', 3)]);
  const recebe = await personagem('Quem recebe', { cp: 0 });
  const paga = await personagem('Quem paga', { gp: 2 });
  const npc = (await rpc(U.mestre,'codex_save',C,null,0,JSON.stringify({category:'npc',systemId:'dnd5e-2014',title:'Escudeiro',fields:{},sheet:[]}))).rows[0].r as string;
  const s = await rpc(U.mestre,'codex_npc_inventory_save',C,npc,0,'[]',JSON.stringify({ gp: 1 })); expect(s.error).toBeUndefined();
  const r = await rpc(U.mestre, 'codex_entrega_comercial_lote', C, null, origem, (await estado(origem)).version,
    JSON.stringify([{ item: 'pao', destino: recebe, quantidade: 2 }]), randomUUID(),
    JSON.stringify([{ pagador: paga, valor: 5, moeda: 'sp' }, { pagador: npc, valor: 3, moeda: 'cp' }]));
  expect(r.error).toBeUndefined();
  const ficha = await carteira(paga) as unknown as { currency: Record<string, number>; play: { historico: { texto: string }[] } };
  expect(ficha.currency).toMatchObject({ gp: 1, sp: 5 });
  expect(ficha.play.historico[0].texto).toBe('Pagou 5 PP em Estalagem');
  const npcInv = (await db.query<{ coins: Record<string, number> }>('select coins from public.codex_npc_inventory where note_id=$1', [npc])).rows[0].coins;
  expect(npcInv).toMatchObject({ gp: 0, sp: 9, cp: 7 });
  expect((await estado(origem)).coins).toMatchObject({ sp: 5, cp: 3 });
  // quem não é personagem nem NPC da campanha continua recusado
  const fora = await rpc(U.mestre, 'codex_entrega_comercial_lote', C, null, origem, (await estado(origem)).version,
    JSON.stringify([{ item: 'pao', destino: recebe, quantidade: 1 }]), randomUUID(), JSON.stringify([{ pagador: randomUUID(), valor: 1, moeda: 'cp' }]));
  expect(fora.error).toContain('pagamento_invalido');
  expect((await as(U.ana, 'select public.codex_comercio_0073_capability() as r')).rows[0].r).toBe(true);
 });

 it('rollback volta ao troco da 0067 e só personagens pagam, sem mexer em dados', async () => {
  await db.exec(readFileSync(join(dir, '../rollback/0073_comercio_troco_npc_historico_down.sql'), 'utf8'));
  await db.query("update public.campaigns set enabled_coins=$2 where id=$1", [C, ['cp','sp','ep','gp','pp']]);
  const saldo = (await db.query<{ s: Record<string, number> }>("select private_ficha.pagar_na_campanha($1,'{\"gp\":50}'::jsonb,5,'sp') as s", [C])).rows[0].s;
  expect(saldo).toEqual({ gp: 49, ep: 1 });
  expect((await as(U.mestre, 'select public.codex_comercio_0073_capability()')).error).toBeDefined();
 });
});
