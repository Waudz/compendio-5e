import { describe, expect, it, vi } from "vitest";
import { registrosDePrevia } from "./registrosDePrevia";
import type { Registro, RegistrosApi } from "./registros";

const r = (id: string, kind: string, visibility: string) => ({ id, kind, visibility, title: id }) as unknown as Registro;
const dados = [r("pub", "diary", "campaign"), r("priv", "diary", "private"), r("cena", "scene", "campaign"), r("heroi", "character", "campaign"), r("segredo", "character", "private"), r("bandido", "npc", "campaign")];

describe("registros na visão de jogador", () => {
  const api = { list: async (_c: string, kind: string) => ({ ok: true, data: dados.filter(d => (d.kind as string) === kind || kind === "character" && (d.kind as string) === "npc") }), get: async (id: string) => ({ ok: true, data: dados.find(d => d.id === id) ?? null }),
    create: vi.fn(), update: vi.fn(), remove: vi.fn() } as unknown as RegistrosApi;
  const visao = registrosDePrevia(api);
  it("entrega só o Diário compartilhado", async () => {
    const lista = await visao.list("c", "diary");
    expect(lista.ok && lista.data.map(x => x.id)).toEqual(["pub"]);
    for (const id of ["priv", "cena"]) { const um = await visao.get(id); expect(um.ok && um.data).toBeNull(); }
  });
  it("entrega os aventureiros publicados, nunca os privados nem os NPCs", async () => {
    const lista = await visao.list("c", "character");
    expect(lista.ok && lista.data.map(x => x.id)).toEqual(["heroi"]);
    for (const id of ["segredo", "bandido"]) { const um = await visao.get(id); expect(um.ok && um.data).toBeNull(); }
  });
  it("não grava nada", async () => {
    expect((await visao.update("pub", 1, {})).ok).toBe(false);
    expect((await visao.remove("pub")).ok).toBe(false);
    expect(api.update).not.toHaveBeenCalled();
  });
});

import { numeroSessao, tituloDoRegistro } from "./registros";
describe("sessão 0", () => {
  it("aceita 0 como número e mostra no título", () => {
    const r = { kind: "diary", title: "One shot", meta: { numero: 0 } } as never;
    expect(numeroSessao(r)).toBe(0);
    expect(tituloDoRegistro(r)).toBe("Sessão 0 · One shot");
    expect(numeroSessao({ meta: {} } as never)).toBeNull();
  });
});
