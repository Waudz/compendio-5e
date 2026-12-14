// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from "vitest";
import { compartilharLeituras, esquecerTudo, limparImagens, limparLeituras } from "./leituras";

const base = "https://x.supabase.co/rest/v1/";
const fake = () => vi.fn(async () => new Response("[1]", { status: 200 }));
const rpc = (nome: string) => [base + "rpc/" + nome, { method: "POST", body: '{"p":1}' }] as const;
beforeEach(esquecerTudo);

describe("leituras com memória", () => {
  it("vários pedidos iguais viram um só, e cada um lê o corpo", async () => {
    const buscar = fake(), f = compartilharLeituras(buscar);
    const rs = await Promise.all([1, 2, 3, 4].map(() => f(...rpc("codex_list"))));
    expect(await Promise.all(rs.map(r => r.json()))).toHaveLength(4);
    expect(buscar).toHaveBeenCalledTimes(1);
  });
  it("lista pesada vale 1 minuto; vida e fichas não a derrubam, gravação do Compêndio e aviso sim", async () => {
    let t = 0; const buscar = fake(), f = compartilharLeituras(buscar, () => t);
    const lista = () => f(...rpc("codex_list"));
    await lista(); t = 30_000; await lista();
    await f(...rpc("alterar_vitais")); await f(base + "character_sheets?id=1", { method: "PATCH" }); await lista();
    expect(buscar).toHaveBeenCalledTimes(3);
    await f(...rpc("codex_save")); await lista();
    window.dispatchEvent(new Event("compendio:conhecimento")); await lista();
    t = 120_000; await lista();
    expect(buscar).toHaveBeenCalledTimes(7);
  });
  it("imagens não são baixadas de novo a cada mudança da campanha, só quando as imagens mudam", async () => {
    let t = 0; const buscar = fake(), f = compartilharLeituras(buscar, () => t);
    const img = () => f(...rpc("codex_discovery_images"));
    await img(); limparLeituras(); await f(...rpc("codex_save")); t = 600_000; await img();
    expect(buscar).toHaveBeenCalledTimes(2);
    limparImagens(); await img();
    await f(...rpc("codex_gallery_add")); await img();
    expect(buscar).toHaveBeenCalledTimes(5);
  });
  it("capa: o endereço assinado é reaproveitado; falha não fica guardada; login não passa", async () => {
    const ok = fake(), f = compartilharLeituras(ok);
    const assinar = () => f("https://x.supabase.co/storage/v1/object/sign/capas/a", { method: "POST", body: '{"expiresIn":3600}' });
    await assinar(); await assinar();
    expect(ok).toHaveBeenCalledTimes(1);
    const ruim = vi.fn(async () => new Response("", { status: 504 })), g = compartilharLeituras(ruim);
    await g(...rpc("codex_holders")); await g(...rpc("codex_holders"));
    await g("https://x.supabase.co/auth/v1/token", { method: "POST" }); await g("https://x.supabase.co/auth/v1/token", { method: "POST" });
    expect(ruim).toHaveBeenCalledTimes(4);
  });
});

it("entrega coletiva atualiza estoque e fichas sem reler as definições", async () => {
  const buscar = fake(), f = compartilharLeituras(buscar);
  const definicoes = () => f(...rpc("codex_definitions_for"));
  const estoque = () => f(...rpc("codex_comercio_inventarios"));
  const ficha = () => f(base + "character_sheets?id=1");
  await Promise.all([definicoes(), estoque(), ficha()]);
  await f(...rpc("codex_entrega_comercial_lote"));
  await Promise.all([definicoes(), estoque(), ficha()]);
  expect(buscar).toHaveBeenCalledTimes(6);
});
