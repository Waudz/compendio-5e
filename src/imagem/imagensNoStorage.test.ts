import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { enviarImagem, moverImagensAntigas, paraArquivo, servicosParaArquivo } from "./imagensNoStorage";

const A = "data:image/png;base64,iVBORw0KGgoAAAA=", B = "data:image/webp;base64,UklGRgAAAABXRUJQ";
const resumo = (d: string) => createHash("sha256").update(Buffer.from(d.split(",")[1], "base64")).digest("hex");
const CID = "11111111-1111-4111-8111-111111111111";

function cliente({ capacidade = true, jaExiste = false, dados = {} as Record<string, unknown> } = {}) {
  const enviados: { caminho: string; opcoes: Record<string, unknown> }[] = [], chamadas: [string, Record<string, unknown>][] = [];
  const rpc = vi.fn(async (fn: string, args: Record<string, unknown>) => {
    chamadas.push([fn, args]);
    if (fn === "codex_image_files_capability") return capacidade ? { data: true, error: null } : { data: null, error: { code: "PGRST202" } };
    return { data: dados[fn] ?? null, error: null };
  });
  const balde = {
    upload: vi.fn(async (caminho: string, _corpo: Blob, opcoes: Record<string, unknown>) => { enviados.push({ caminho, opcoes }); return jaExiste ? { data: null, error: { statusCode: "409", message: "The resource already exists" } } : { data: { path: caminho }, error: null }; }),
    getPublicUrl: (caminho: string) => ({ data: { publicUrl: `https://abc.supabase.co/storage/v1/object/public/campaign-images/${caminho}` } }),
  };
  const client = {
    rpc, storage: { from: () => balde },
    from: () => ({ select: () => ({ eq: async () => ({ data: dados.codex_storages ?? [], error: null }) }) }),
  } as unknown as SupabaseClient;
  return { client, enviados, chamadas };
}

describe("imagens no Storage", () => {
  it("o nome do arquivo é o resumo do conteúdo e o cache é de um ano; enviar de novo a mesma imagem não é erro", async () => {
    const c = cliente({ jaExiste: true });
    const r = await enviarImagem(c.client, CID, A);
    expect(c.enviados[0].caminho).toBe(`${CID}/${resumo(A)}.png`);
    expect(c.enviados[0].opcoes).toMatchObject({ upsert: false, cacheControl: "31536000", contentType: "image/png" });
    expect(r).toEqual({ hash: resumo(A), url: `https://abc.supabase.co/storage/v1/object/public/campaign-images/${CID}/${resumo(A)}.png` });
  });
  it("sem a 0068 no banco a imagem continua indo como texto; 'nenhuma', nulo e endereço passam como estão", async () => {
    const sem = cliente({ capacidade: false });
    expect(await paraArquivo(sem.client, CID, A)).toBe(A);
    expect(sem.enviados).toHaveLength(0);
    const com = cliente();
    expect(await paraArquivo(com.client, CID, "nenhuma")).toBe("nenhuma");
    expect(await paraArquivo(com.client, CID, null)).toBeNull();
    expect(await paraArquivo(com.client, CID, B)).toMatch(/campaign-images\/.+\.webp$/);
    const servicos = await servicosParaArquivo(com.client, CID, [{ id: "a", image: A }, { id: "b" }]);
    expect(servicos?.[0].image).toMatch(/\.png$/); expect(servicos?.[1]).toEqual({ id: "b" });
  });
  it("o mestre move cada imagem antiga uma vez só, mesmo repetida em vários lugares", async () => {
    const c = cliente({ dados: {
      codex_discovery_images: { Carta: A, Mapa: "nenhuma" },
      codex_gallery_list: [{ image: A }, { image: B }, { image: "https://abc.supabase.co/storage/v1/object/public/campaign-images/x/y.png" }],
      codex_storages: [{ image: A, services: [{ image: B }] }],
    } });
    expect(await moverImagensAntigas(c.client, "22222222-2222-4222-8222-222222222222")).toBe(2);
    const trocas = c.chamadas.filter(([fn]) => fn === "codex_image_move").map(([, a]) => a.p_hash);
    expect(trocas.sort()).toEqual([resumo(A), resumo(B)].sort());
    expect(c.enviados).toHaveLength(2);
  });
});
