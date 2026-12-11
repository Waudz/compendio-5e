import { describe, expect, it, vi } from "vitest";
import { registrosDePrevia } from "./registrosDePrevia";
import type { Registro, RegistrosApi } from "./registros";

const r = (id: string, kind: string, visibility: string) => ({ id, kind, visibility, title: id }) as unknown as Registro;
const dados = [r("pub", "diary", "campaign"), r("priv", "diary", "private"), r("cena", "scene", "campaign")];

describe("registros na visão de jogador", () => {
  const api = { list: async () => ({ ok: true, data: dados }), get: async (id: string) => ({ ok: true, data: dados.find(d => d.id === id) ?? null }),
    create: vi.fn(), update: vi.fn(), remove: vi.fn() } as unknown as RegistrosApi;
  const visao = registrosDePrevia(api);
  it("entrega só o Diário compartilhado", async () => {
    const lista = await visao.list("c", "diary");
    expect(lista.ok && lista.data.map(x => x.id)).toEqual(["pub"]);
    for (const id of ["priv", "cena"]) { const um = await visao.get(id); expect(um.ok && um.data).toBeNull(); }
  });
  it("não grava nada", async () => {
    expect((await visao.update("pub", 1, {})).ok).toBe(false);
    expect((await visao.remove("pub")).ok).toBe(false);
    expect(api.update).not.toHaveBeenCalled();
  });
});
