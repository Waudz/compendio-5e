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

let db: PGlite, cid: string, local: string, vila: string, npc: string, loja: string, comprador: string, dona: string, propria: string, bau: string;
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
  dona = await registro("npc", "Tesoureira");
  comprador = await registro("npc", "Aventureiro");
  loja = await save(null, npc, "Loja antiga", "estoque", local);
  await rpc(master, "codex_storage_content", cid, loja, 1, '[{"id":"a","itemId":"dagger","quantity":5}]', '{"gp":10}', '{"a":{"v":2,"u":"gp"}}');
  await db.exec(readFileSync(join(dir, "0044_inventario_dos_locais.sql"), "utf8"));
  await db.exec(readFileSync(join(dir, "0045_ofertas_comerciais.sql"), "utf8"));
  propria = await save(null, null, "Oficina", "inventario_local", local);
  bau = await save(null, dona, "Baú da Tesoureira", "deposito", null);
  await rpc(master, "codex_storage_content", cid, propria, 1, '[{"id":"f","itemId":"torch","quantity":3}]', '{"gp":31}', '{}');
  await rpc(master, "codex_storage_content", cid, bau, 1, '[{"id":"b","itemId":"dagger","quantity":4}]', '{"gp":7}', '{}');
  await rpc(master, "codex_npc_inventory_save", cid, comprador, 0, '[]', '{"gp":7}');
}, 30000);
afterAll(async () => { await db?.close(); });


it("vende de dois inventários em uma operação e paga a tesoureira, preservando o legado", async () => {
  const comercio = await rpc(master, "codex_comercio_salvar", cid, null, 0, "Oficina e mercado", [dona, local, npc], dona) as string;
  const lista = (registro: string) => rpc(master, "codex_comercio_listar", cid, registro);
  expect(await lista(local)).toMatchObject([{ id: comercio, financeiro: dona }]);
  expect(await lista(dona)).toEqual(await lista(local));
  expect(await lista(vila)).toEqual([]);
  await expect(rpc(player, "codex_comercio_listar", cid, local)).rejects.toThrow(/sem_permissao/);
  await expect(rpc(master, "codex_comercio_salvar", cid, comercio, 1, "Inválido", [vila], null)).rejects.toThrow(/vinculos_invalidos/);

  const a = { origem: propria, exemplar: "f", disponivel: true, valor: 3, moeda: "gp" };
  const b = { origem: bau, exemplar: "b", disponivel: true, valor: 2, moeda: "gp" };
  await expect(rpc(master, "codex_comercio_ofertar", cid, comercio, 1, JSON.stringify([{ ...b, origem: loja }])))
    .rejects.toThrow(/exemplar_indisponivel/);
  await rpc(master, "codex_comercio_ofertar", cid, comercio, 1, JSON.stringify([a, b]));
  type Origem = { id: string; itens: { oferta: string; exemplar: { quantity: number }; valor: number }[] };
  const inventarios = () => rpc(master, "codex_comercio_inventarios", cid, comercio) as Promise<Origem[]>;
  const origens = await inventarios();
  const idA = origens.find(o => o.id === propria)!.itens[0].oferta;
  const idB = origens.find(o => o.id === bau)!.itens[0].oferta;
  const vender = (quantidade: number, valor: number) => rpc(master, "codex_comercio_vender", cid, comercio, 2, comprador,
    JSON.stringify([{ oferta: idA, quantidade, valor, moeda: "gp" }, { oferta: idB, quantidade: 1, valor: 2, moeda: "gp" }]),
    true, "00000000-0000-4000-8000-000000000221");

  await expect(vender(1, 10)).rejects.toThrow(/moedas_insuficientes/);
  expect(await inventarios()).toEqual(origens);
  expect(await inv(comprador)).toEqual({ items: [], coins: { gp: 7 } });
  await vender(1, 3);
  await vender(1, 3);
  expect(await inv(comprador)).toMatchObject({ items: [{ itemId: "torch", quantity: 1 }, { itemId: "dagger", quantity: 1 }], coins: { gp: 2 } });
  expect(await inv(dona)).toMatchObject({ items: [], coins: { gp: 5 } });
  expect(await inv(propria)).toMatchObject({ items: [{ quantity: 2 }], coins: { gp: 31 } });
  expect(await inv(bau)).toMatchObject({ items: [{ quantity: 3 }], coins: { gp: 7 } });
  expect((await db.query("select prices from public.codex_storages where id=$1", [loja])).rows).toEqual([{ prices: { a: { v: 2, u: "gp" } } }]);
});

it("converte estoques sem duplicar exemplares e preserva saldos, preços e vínculos", async () => {
  const soNpc = await save(null, npc, "Loja ambulante", "estoque", null);
  const ambiguo = await save(null, null, "Banca sem local", "estoque", null);
  const colisao = await save(null, npc, "Loja com ID repetido", "estoque", local);
  const original = { id: "amb", itemId: "torch", quantity: 2, customName: "Tocha de latão" };

  await rpc(master, "codex_storage_content", cid, soNpc, 1, '[{"id":"n","itemId":"dagger","quantity":2}]', '{"sp":2}', '{}');
  await rpc(master, "codex_storage_content", cid, ambiguo, 1, JSON.stringify([original]), '{"gp":4}', '{"amb":{"v":1,"u":"sp"}}');
  await rpc(master, "codex_storage_content", cid, colisao, 1, '[{"id":"f","itemId":"longsword","quantity":1}]', '{"cp":4}', '{"f":{"v":4,"u":"gp"}}');
  await db.exec(readFileSync(join(__dirname, "migrations", "0046_conversao_de_estoques.sql"), "utf8"));
  expect((await db.query("select count(*)::int as n from public.codex_storages where kind='estoque'")).rows).toEqual([{ n: 4 }]);

  await expect(rpc(player, "codex_converter_estoques", cid)).rejects.toThrow(/sem_permissao/);
  expect(await rpc(master, "codex_converter_estoques", cid)).toEqual({ comercios: 4, exemplares: 4, exemplaresMovidos: 2, recipientesPreservados: 2 });
  expect(await rpc(master, "codex_converter_estoques", cid)).toEqual({ comercios: 0, exemplares: 0, exemplaresMovidos: 0, recipientesPreservados: 0 });

  const lojas = await rpc(master, "codex_comercio_listar", cid, local) as { id: string; vinculos: string[] }[];
  expect(lojas.find(l => l.id === loja)?.vinculos).toEqual(expect.arrayContaining([npc, local]));
  expect(await inv(propria)).toMatchObject({ coins: { gp: 41 }, items: expect.arrayContaining([{ id: "a", itemId: "dagger", quantity: 5 }]) });
  expect(await inv(npc)).toMatchObject({ coins: { sp: 2 }, items: [{ id: "n", itemId: "dagger", quantity: 2 }] });
  expect(await inv(ambiguo)).toEqual({ items: [original], coins: { gp: 4 } });
  expect(await inv(colisao)).toMatchObject({ coins: { cp: 4 }, items: [{ id: "f", itemId: "longsword", quantity: 1 }] });
  expect(await rpc(master, "codex_comercio_inventarios", cid, loja)).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: propria, itens: expect.arrayContaining([expect.objectContaining({ valor: 2, moeda: "gp", exemplar: { id: "a", itemId: "dagger", quantity: 5 } })]) }),
  ]));
  expect((await db.query("select id from public.codex_storages where id=any($1::uuid[])", [[loja, soNpc]])).rows).toEqual([]);
});
