import { expect, it, vi } from "vitest";
import type { CodexApi } from "../compendio/conhecimento";
import { definicaoDoProprio, salvarNoCatalogo } from "./salvarNoCatalogo";

const pronto = { customName: "Lente do avô", quantity: 4, description: "Riscada", proprio: { categoria: "outro" as const, peso: 0.2, valor: { v: 2, u: "pp" as const }, imagem: "data:image/webp;base64,AA" } };

it("a definição guarda nome, categoria, descrição, peso e valor; a quantidade fica no exemplar", () => {
  const d = definicaoDoProprio(pronto, "custom-1");
  expect(d).toMatchObject({ id: "custom-1", nome: "Lente do avô", descricao: "Riscada", item: { categoria: "equipamento", peso: 0.2, custo: { v: 20, u: "gp" }, raridade: "mundano" } });
  expect(JSON.stringify(d)).not.toContain('"quantity"');
});

it("se a imagem falhar, a definição recém-criada é removida", async () => {
  const removeDefinition = vi.fn(async () => {});
  const api = { saveDefinition: vi.fn(async () => 1), removeDefinition, adicionarImagemDeItem: vi.fn(async () => { throw new Error("sem galeria"); }) } as unknown as CodexApi;
  await expect(salvarNoCatalogo(api, "c", pronto)).rejects.toThrow("sem galeria");
  expect(removeDefinition).toHaveBeenCalledTimes(1);
});
