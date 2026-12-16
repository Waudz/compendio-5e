// Migração 0093 em PostgreSQL em memória (PGlite): quantidade 0 passa a valer na validação dos itens. Dados FICTÍCIOS.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { storageStub } from "./stub-storage";

const dir = join(__dirname, "migrations");
const stub = `create role anon nologin; create role authenticated nologin; create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated; grant usage on schema public to anon, authenticated;` + storageStub;
let db: PGlite;
const item = (quantity: number) => JSON.stringify([{ id: "a1", itemId: "pocao-de-cura", quantity }]);
const checar = async (q: number) => { try { await db.query("select public.codex_npc_inventory_check($1::jsonb, '{}'::jsonb)", [item(q)]); return "ok"; } catch (e) { return (e as Error).message; } };

beforeAll(async () => {
  db = new PGlite(); await db.exec(stub);
  for (const f of readdirSync(dir).filter(f => f.endsWith(".sql") && f < "0093").sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
}, 120_000);

describe("0093: item sem estoque", () => {
  it("antes: quantidade 0 é recusada", async () => { expect(await checar(0)).toBe("inventario_invalido"); });
  it("depois: aceita 0, continua aceitando 1 e recusa negativos e acima do limite", async () => {
    await db.exec(readFileSync(join(dir, "0093_item_sem_estoque.sql"), "utf8"));
    await db.exec(readFileSync(join(dir, "0093_item_sem_estoque.sql"), "utf8"));   // idempotente
    expect(await checar(0)).toBe("ok");
    expect(await checar(3)).toBe("ok");
    expect(await checar(-1)).toBe("inventario_invalido");
    expect(await checar(1000001)).toBe("inventario_invalido");
  });
  it("rollback: volta a recusar 0", async () => {
    await db.exec(readFileSync(join(__dirname, "rollback", "0093_item_sem_estoque_down.sql"), "utf8"));
    expect(await checar(0)).toBe("inventario_invalido");
    expect(await checar(1)).toBe("ok");
  });
});
