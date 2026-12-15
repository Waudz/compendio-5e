// Desempenho: com a mesma revisão e outra versão vital (só PV/temporários/condições/PV máximo mudaram), lerVitais traz só esses
// campos e os junta à ficha guardada; revisão nova traz a ficha inteira.
import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createFichasApi } from "./fichas";

function cliente(linha: { revision: number; vitals_version: number; draft: Record<string, unknown> }) {
  const pedidos: string[] = [];
  const client = { from: () => ({ select: (cols: string) => ({ in: async () => {
    pedidos.push(cols);
    const d = linha.draft;
    if (cols.includes("pv:")) return { data: [{ character_id: "p1", revision: linha.revision, vitals_version: linha.vitals_version, pv: d.currentHp ?? null, temp: d.temporaryHp ?? null, max: d.pvMaximo ?? null, play: d.play ?? null }], error: null };
    if (cols.includes("draft")) return { data: [{ character_id: "p1", revision: linha.revision, vitals_version: linha.vitals_version, draft: structuredClone(d) }], error: null };
    return { data: [{ character_id: "p1", revision: linha.revision, vitals_version: linha.vitals_version }], error: null };
  } }) }) } as unknown as SupabaseClient;
  return { api: createFichasApi(client), pedidos };
}

describe("lerVitais", () => {
  it("só o estado vital mudou: vêm só os campos vitais, o resto da ficha continua o guardado", async () => {
    const linha = { revision: 3, vitals_version: 7, draft: { name: "Brenna", currentHp: 20, temporaryHp: 0, inventory: [{ id: "x" }], play: { condicoes: [] } } as Record<string, unknown> };
    const { api, pedidos } = cliente(linha);
    const a = await api.lerVitais(["p1"]);
    expect(a.ok && a.data[0].pv).toBe(20);
    linha.vitals_version = 8; linha.draft = { ...linha.draft, currentHp: 12, temporaryHp: 5, pvMaximo: 30, play: { condicoes: ["Caído"] } };
    pedidos.length = 0;
    const b = await api.lerVitais(["p1"]);
    expect(pedidos.some(c => c.includes("pv:"))).toBe(true);
    expect(pedidos.some(c => /\bdraft\b(?!-)/.test(c.replace(/draft->\w+/g, "")))).toBe(false);
    if (!b.ok) throw Error("falhou");
    expect(b.data[0]).toMatchObject({ pv: 12, temp: 5, condicoes: ["Caído"], versao: 8 });
    expect(b.data[0].draft).toMatchObject({ name: "Brenna", inventory: [{ id: "x" }], pvMaximo: 30 });
    linha.revision = 4; linha.vitals_version = 9; linha.draft = { ...linha.draft, name: "Brenna Forge" };
    pedidos.length = 0;
    const c = await api.lerVitais(["p1"]);
    expect(pedidos.some(x => x.endsWith("draft"))).toBe(true);
    expect(c.ok && c.data[0].draft.name).toBe("Brenna Forge");
  });
});
