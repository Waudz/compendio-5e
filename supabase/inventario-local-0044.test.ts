import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, afterAll, expect, it } from "vitest";
import { storageStub } from "./stub-storage";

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

let db: PGlite, cid: string, local: string, vila: string, npc: string, loja: string;
const master='00000000-0000-4000-8000-000000000001', player='00000000-0000-4000-8000-000000000002';
async function como<T>(who:string|null,f:()=>Promise<T>){
 await db.exec(`set role ${who?'authenticated':'anon'}`);
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[who??'']);
 try{return await f();}finally{await db.exec('reset role');}
}
const rpc=(who:string|null,fn:string,...args:unknown[])=>como(who,async()=>(await db.query<{r:unknown}>(`select public.${fn}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as r`,args)).rows[0].r);
type Inv={items:{id:string;itemId:string;quantity:number;customName?:string}[];coins:Record<string,number>};
const inv=(id:string)=>rpc(master,'codex_holder',cid,id) as Promise<Inv>;

const save = (id: string | null, owner: string | null, nome: string, tipo: string, lugar: string | null) =>
  rpc(master, "codex_storage_save", cid, id, owner, nome, tipo, lugar) as Promise<string>;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(stub);
  const dir = join(__dirname, "migrations");
  for (const arquivo of readdirSync(dir).filter(x => /^\d+.*\.sql$/.test(x) && x < "0044").sort()) {
    await db.exec(readFileSync(join(dir, arquivo), "utf8"));
  }
  await db.query("insert into auth.users(id,email) values($1,$2),($3,$4)", [master, "m@example.invalid", player, "j@example.invalid"]);
  cid = await rpc(master, "create_campaign", "Teste", "") as string;
  await rpc(player, "join_campaign", await rpc(master, "create_invite", cid, 10, 7));
  const registro = (category: string, title: string, type?: string) => rpc(master, "codex_save", cid, null, 0,
    JSON.stringify({ category, systemId: "dnd5e-2014", title, description: [], fields: type ? { type } : {}, sheet: [] })) as Promise<string>;
  local = await registro("location", "Oficina", "Oficina");
  vila = await registro("location", "Julkoun", "Vila");
  npc = await registro("npc", "Comerciante");
  loja = await save(null, npc, "Loja antiga", "estoque", local);
  await rpc(master, "codex_storage_content", cid, loja, 1, '[{"id":"a","itemId":"dagger","quantity":5}]', '{"gp":10}', '{"a":{"v":2,"u":"gp"}}');
  await db.exec(readFileSync(join(dir, "0044_inventario_dos_locais.sql"), "utf8"));
}, 30000);
afterAll(async () => { await db?.close(); });

it("guarda itens e moedas no local de maneira independente do estoque anterior e do recipiente", async () => {
  const anterior = await db.query("select kind, items, coins, prices from public.codex_storages where id=$1", [loja]);
  const inventario = await save(null, null, "Oficina", "inventario_local", local);
  const bau = await save(null, npc, "Baú", "deposito", local);
  await rpc(master, "codex_storage_content", cid, inventario, 1, '[{"id":"b","itemId":"torch","quantity":3}]', '{"gp":90}', '{}');
  await rpc(master, "codex_trade_batch", cid, inventario, bau, '[{"item":"b","quantity":1}]', false, "00000000-0000-4000-8000-000000000099");
  expect(await inv(inventario)).toMatchObject({ items: [{ itemId: "torch", quantity: 2 }], coins: { gp: 90 } });
  expect(await inv(bau)).toMatchObject({ items: [{ itemId: "torch", quantity: 1 }], coins: {} });
  expect(await db.query("select kind, items, coins, prices from public.codex_storages where id=$1", [loja])).toEqual(anterior);
  await expect(save(null, null, "Duplicado", "inventario_local", local)).rejects.toThrow(/codex_storages_inventario_local/);
  await expect(rpc(master, "codex_storage_link", cid, inventario, npc, local)).rejects.toThrow(/inventario_de_local_fixo/);
  await expect(rpc(player, "codex_holder", cid, inventario)).rejects.toThrow(/sem_permissao/);
  const rollback = readFileSync(join(__dirname, "rollback", "0044_inventario_dos_locais_down.sql"), "utf8");
  await expect(db.exec(rollback)).rejects.toThrow(/inventarios_de_local_existentes/);
  await db.exec("rollback");
});

it("recusa inventário em locais geográficos, sem local ou com NPC responsável", async () => {
  await expect(save(null, null, "Julkoun", "inventario_local", vila)).rejects.toThrow(/local_sem_inventario/);
  await expect(save(null, null, "Sem local", "inventario_local", null)).rejects.toThrow(/local_sem_inventario/);
  await expect(save(null, npc, "Com NPC", "inventario_local", local)).rejects.toThrow(/local_sem_inventario/);
  await expect(save(loja, null, "Conversão indevida", "inventario_local", local)).rejects.toThrow(/inventario_de_local_fixo/);
});
