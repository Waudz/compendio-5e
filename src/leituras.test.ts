// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { compartilharLeituras, limparLeituras } from "./leituras";

const base = "https://x.supabase.co/rest/v1/";
const fake = () => vi.fn(async () => new Response("[1]", { status: 200 }));
const rpc = (nome: string) => [base + "rpc/" + nome, { method: "POST", body: '{"p":1}' }] as const;

describe("leituras compartilhadas", () => {
  it("vários pedidos iguais viram um só, e cada um lê o corpo", async () => {
    const buscar = fake(), f = compartilharLeituras(buscar);
    const rs = await Promise.all([1, 2, 3, 4].map(() => f(...rpc("codex_list"))));
    expect(await Promise.all(rs.map(r => r.json()))).toHaveLength(4);
    await f(...rpc("codex_list"));
    expect(buscar).toHaveBeenCalledTimes(1);
  });
  it("gravação, aviso de mudança e validade fazem ler de novo", async () => {
    let t = 0; const buscar = fake(), f = compartilharLeituras(buscar, () => t);
    const ler = () => f(base + "character_sheets?select=*");
    await ler(); await f(...rpc("codex_save")); await ler();
    window.dispatchEvent(new Event("compendio:conhecimento")); await ler();
    limparLeituras(); await ler();
    t = 10_000; await ler();
    expect(buscar).toHaveBeenCalledTimes(6);
  });
  it("falha não fica guardada; login não passa pelo compartilhamento", async () => {
    const buscar = vi.fn(async () => new Response("", { status: 504 })), f = compartilharLeituras(buscar);
    await f(...rpc("codex_holders")); await f(...rpc("codex_holders"));
    await f("https://x.supabase.co/auth/v1/token", { method: "POST" });
    await f("https://x.supabase.co/auth/v1/token", { method: "POST" });
    expect(buscar).toHaveBeenCalledTimes(4);
  });
});
