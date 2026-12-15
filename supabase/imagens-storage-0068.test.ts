// Migração 0068 (PROPOSTA) em PostgreSQL em memória (PGlite). Dados FICTÍCIOS; não é o Supabase hospedado.
import { createHash, randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { storageStub } from "./stub-storage";

const dir = join(__dirname, "migrations");
const U = { mestre: "00000000-0000-0000-0000-00000000000a", ana: "00000000-0000-0000-0000-00000000000b", fora: "00000000-0000-0000-0000-00000000000d" };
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
let db: PGlite, C: string, bau: string, loja: string;
async function as(uid: string | null, q: string, params: unknown[] = []): Promise<R> {
  await db.exec(`set role ${uid ? "authenticated" : "anon"}; select set_config('request.jwt.claim.sub', '${uid ?? ""}', false);`);
  try { return { rows: (await db.query<Record<string, unknown>>(q, params)).rows }; }
  catch (e) { return { rows: [], error: (e as Error).message }; }
  finally { await db.exec("reset role"); }
}
const rpc = (uid: string, fn: string, ...a: unknown[]) => as(uid, `select public.${fn}(${a.map((_, i) => `$${i + 1}`).join(",")}) as r`, a);

// duas imagens diferentes (bytes quaisquer: o banco só confere o formato) e o resumo de cada uma
const A = "data:image/png;base64,iVBORw0KGgoAAAA=", B = "data:image/webp;base64,UklGRgAAAABXRUJQ";
const resumo = (d: string) => createHash("sha256").update(Buffer.from(d.split(",")[1], "base64")).digest("hex");
const url = (cid: string, d: string, ext = "png") => `https://abc.supabase.co/storage/v1/object/public/campaign-images/${cid}/${resumo(d)}.${ext}`;
const enviar = (uid: string, nome: string) => as(uid, "insert into storage.objects(bucket_id, name) values ('campaign-images', $1)", [nome]);
const servico = (image: string) => ({ id: "quarto", name: "Quarto", category: "Hospedagem", unit: "noite", price: { v: 5, u: "sp" }, image });

beforeAll(async () => {
  db = new PGlite(); await db.exec(stub);
  for (const f of readdirSync(dir).filter(f => f.endsWith(".sql")).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  for (const [n, id] of Object.entries(U)) await db.query("insert into auth.users (id, email) values ($1, $2)", [id, `${n}@exemplo.com`]);
  C = (await rpc(U.mestre, "create_campaign", "Mesa", "")).rows[0].r as string;
  const codigo = (await rpc(U.mestre, "create_invite", C, 10, 7)).rows[0].r as string;
  await rpc(U.ana, "join_campaign", codigo);
  // situação de antes: tudo em texto, a mesma imagem A repetida em vários lugares
  const preparo: [string, ...unknown[]][] = [["codex_discovery_image_set", C, "Carta", A], ["codex_gallery_add", C, "Mapa", "Mapa antigo", A, true], ["codex_gallery_add", C, "Livro", "Capa", B, false]];
  for (const [fn, ...a] of preparo) { const r = await rpc(U.mestre, fn, ...a); if (r.error) throw new Error(r.error); }
  bau = (await rpc(U.mestre, "codex_storage_save", C, null, null, "Baú", "deposito", null)).rows[0].r as string;
  const i = await rpc(U.mestre, "codex_storage_image", C, bau, A); if (i.error) throw new Error(i.error);
  const r = await as(U.mestre, "select public.codex_commercial_create($1,null,'Estalagem',null,'[]'::jsonb,'{}'::jsonb,$2::jsonb,'{}'::text[],null) as r", [C, JSON.stringify([servico(A)])]);
  if (r.error) throw new Error(r.error);
  loja = r.rows[0].r as string;
}, 120_000);

const imagens = async () => ({
  carta: (await db.query<{ image: string }>("select image from public.campaign_discovery_images where campaign_id=$1 and tipo='Carta'", [C])).rows[0]?.image,
  mapa: (await db.query<{ image: string }>("select image from public.campaign_discovery_images where campaign_id=$1 and tipo='Mapa'", [C])).rows[0]?.image,
  galeria: (await db.query<{ image: string }>("select image from public.campaign_image_gallery where campaign_id=$1 order by name", [C])).rows.map(g => g.image),
  bau: (await db.query<{ image: string }>("select image from public.codex_storages where id=$1", [bau])).rows[0].image,
  servico: (await db.query<{ services: { image: string }[]; version: number }>("select services, version from public.codex_storages where id=$1", [loja])).rows[0],
});

describe("imagens no Storage (0068)", () => {
  it("só o mestre envia arquivo para a pasta da campanha, e só com o nome do resumo", async () => {
    expect((await enviar(U.ana, `${C}/${resumo(A)}.png`)).error).toBeDefined();
    expect((await enviar(U.fora, `${C}/${resumo(A)}.png`)).error).toBeDefined();
    expect((await enviar(U.mestre, `${C}/qualquer.png`)).error).toBeDefined();
    expect((await enviar(U.mestre, `${randomUUID()}/${resumo(A)}.png`)).error).toBeDefined();
    expect((await enviar(U.mestre, `${C}/${resumo(A)}.png`)).error).toBeUndefined();
  });
  it("as colunas aceitam o endereço do arquivo, continuam aceitando o texto antigo e recusam outro endereço", async () => {
    expect((await rpc(U.mestre, "codex_discovery_image_set", C, "Pista", url(C, B, "webp"))).error).toBeUndefined();
    expect((await rpc(U.mestre, "codex_discovery_image_set", C, "Pista", B)).error).toBeUndefined();
    expect((await rpc(U.mestre, "codex_discovery_image_set", C, "Pista", "https://exemplo.com/x.png")).error).toBeDefined();
    expect((await rpc(U.mestre, "codex_storage_image", C, bau, "http://abc.supabase.co/storage/v1/object/public/campaign-images/x.png")).error).toBeDefined();
    await rpc(U.mestre, "codex_discovery_image_set", C, "Pista", null);
  });
  it("jogador não troca; endereço de outra imagem ou arquivo ainda não enviado é recusado", async () => {
    expect((await rpc(U.ana, "codex_image_move", C, resumo(A), url(C, A))).error).toBeDefined();
    expect((await rpc(U.mestre, "codex_image_move", C, resumo(A), url(C, B, "webp"))).error).toContain("dados_invalidos");
    expect((await rpc(U.mestre, "codex_image_move", C, resumo(B), url(C, B, "webp"))).error).toContain("arquivo_inexistente");
    expect((await imagens()).bau).toBe(A);
  });
  it("troca a imagem em todos os lugares da campanha, guarda a cópia e não mexe na versão do comércio", async () => {
    const antes = await imagens();
    const r = await rpc(U.mestre, "codex_image_move", C, resumo(A), url(C, A));
    expect(r.error).toBeUndefined();
    expect(r.rows[0].r).toBe(5);   // Carta, padrão do Mapa, galeria do Mapa, baú e o serviço
    const depois = await imagens();
    expect(depois.carta).toBe(url(C, A)); expect(depois.mapa).toBe(url(C, A)); expect(depois.bau).toBe(url(C, A));
    expect(depois.galeria).toEqual([B, url(C, A)]);   // a outra imagem (B) não muda
    expect(depois.servico.services[0].image).toBe(url(C, A));
    expect(depois.servico.version).toBe(antes.servico.version);
    const copia = (await db.query<{ image: string }>("select image from private_ficha.imagens_movidas where campaign_id=$1", [C])).rows;
    expect(copia).toEqual([{ image: A }]);
    expect((await rpc(U.mestre, "codex_image_move", C, resumo(A), url(C, A))).rows[0].r).toBe(0);   // repetir não faz nada
    expect((await rpc(U.ana, "codex_discovery_images", C)).rows[0].r).toMatchObject({ Carta: url(C, A) });
  });
  it("a reversão devolve o texto original e recusa quando há imagem só no Storage", async () => {
    const rollback = readFileSync(join(__dirname, "..", "supabase", "rollback", "0068_imagens_no_storage_down.sql"), "utf8");
    await enviar(U.mestre, `${C}/${resumo(B)}.webp`);
    await rpc(U.mestre, "codex_discovery_image_set", C, "Pista", url(C, B, "webp"));   // enviada depois, sem cópia em texto
    await expect(db.exec(rollback)).rejects.toThrow(/reversao_recusada/);
    await db.exec("rollback");
    expect((await imagens()).bau).toBe(url(C, A));
    await rpc(U.mestre, "codex_discovery_image_set", C, "Pista", null);
    await db.exec(rollback);
    const volta = await imagens();
    expect(volta.carta).toBe(A); expect(volta.mapa).toBe(A); expect(volta.bau).toBe(A);
    expect(volta.galeria).toEqual([B, A]);
    expect(volta.servico.services[0].image).toBe(A);
    expect((await rpc(U.mestre, "codex_storage_image", C, bau, url(C, A))).error).toBeDefined();   // verificação antiga de volta
    expect((await rpc(U.mestre, "codex_storage_image", C, bau, B)).error).toBeUndefined();
  });
});
