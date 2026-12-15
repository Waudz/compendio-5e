// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { adotarRetratoDaFicha, esquecerRetratoDaFicha, salvarRetratoNoRegistro } from "./retrato";
import type { CodexApi, Conhecimento } from "../compendio/conhecimento";
import type { FichasApi } from "../fichas";
import type { CapaApi } from "../capa";

const base = { id: "n1", category: "npc", systemId: "dnd5e-2014", title: "Mira", secret: "s", fields: { nickname: "Corvo" }, version: 3, visible: true, revealed: ["name"], characterSheet: true } as unknown as Conhecimento;
function cenario(entry: Partial<Conhecimento> = {}, portrait = "storage:ca/arquivo#enq=2,40,60") {
  let atual = { ...base, ...entry } as Conhecimento;
  const api = {
    list: vi.fn(async () => [atual]),
    upload: vi.fn(async () => "ca/n1/novo"),
    save: vi.fn(async (_c: string, _i: string, _v: number, d: object) => { atual = { ...atual, ...d, version: atual.version + 1 } as Conhecimento; return atual.id; }),
    reveal: vi.fn(async (_c: string, _i: string, _v: number, d: { revealed: string[] }) => { atual = { ...atual, revealed: d.revealed, version: atual.version + 1 }; }),
  };
  const fichas = { carregar: vi.fn(async () => ({ ok: true, data: { ficha: { revision: 7, draft: { portrait } } } })), salvar: vi.fn(async () => ({ ok: true })) };
  const capa = { urlDe: vi.fn(async () => ({ ok: true, data: "https://exemplo.test/assinado" })) };
  return { atual: () => atual, api, fichas, capa, adotar: () => adotarRetratoDaFicha(api as unknown as CodexApi, fichas as unknown as FichasApi, capa as unknown as CapaApi, "ca", atual) };
}
const original = globalThis.fetch;
// sem Blob do jsdom no corpo: o Response do Node não sabe lê-lo (object.stream is not a function)
const comArquivo = () => { globalThis.fetch = vi.fn(async () => new Response(new Uint8Array([1]), { headers: { "content-type": "image/png" } })) as typeof fetch; };
afterEach(() => { globalThis.fetch = original; cleanup(); });

describe("fonte única do retrato do NPC", () => {
  it("copia o retrato antigo da ficha para o registro, com o enquadramento, sem revelar e sem mexer na ficha", async () => {
    comArquivo();
    const c = cenario({ revealed: ["name", "image"] });
    expect(await c.adotar()).toBe(true);
    expect(c.api.reveal.mock.calls[0][3]).toMatchObject({ revealed: ["name"] });   // "image" marcada sem imagem não publica nada
    expect(c.api.reveal.mock.invocationCallOrder[0]).toBeLessThan(c.api.save.mock.invocationCallOrder[0]);
    expect(c.atual()).toMatchObject({ imagePath: "ca/n1/novo", framing: { zoom: 2, x: 40, y: 60 }, secret: "s", fields: { nickname: "Corvo" } });
    expect(c.fichas.salvar).not.toHaveBeenCalled();
  });
  it("não toca em registro que já tem imagem, nem em ficha sem retrato", async () => {
    comArquivo();
    const comImagem = cenario({ imagePath: "ca/n1/antigo" }), semRetrato = cenario({}, "");
    expect(await comImagem.adotar()).toBe(false);
    expect(await semRetrato.adotar()).toBe(false);
    expect(comImagem.api.upload).not.toHaveBeenCalled();
    expect(semRetrato.api.save).not.toHaveBeenCalled();
  });
  it("enviar troca a imagem do registro; remover tira a imagem e esvazia o retrato antigo da ficha", async () => {
    const c = cenario({ imagePath: "ca/n1/antigo" });
    await salvarRetratoNoRegistro(c.api as unknown as CodexApi, "ca", "n1", { arquivo: new File(["x"], "a.png") });
    expect(c.atual().imagePath).toBe("ca/n1/novo");
    await salvarRetratoNoRegistro(c.api as unknown as CodexApi, "ca", "n1", { remover: true });
    expect(c.atual().imagePath).toBeUndefined();
    await esquecerRetratoDaFicha(c.fichas as unknown as FichasApi, "n1");
    expect(c.fichas.salvar).toHaveBeenCalledWith("n1", 7, expect.objectContaining({ portrait: "" }));
  });
});
