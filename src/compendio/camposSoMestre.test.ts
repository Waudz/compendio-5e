import { describe, expect, it } from "vitest";
import { CAMPOS } from "./campos";
import { gruposDeChaves } from "./chaves";
import type { Conhecimento } from "./conhecimento";

describe("campos só do mestre (categoria e resumo do NPC)", () => {
  const npc = { id: "n", category: "npc", title: "Dain", fields: { tier: "Reserva", summary: "Trai o grupo no ato 3", occupation: "Ferreiro" }, description: [] } as unknown as Conhecimento;
  it("existem no formulário do NPC e são marcados como só do mestre", () => {
    const marcados = (CAMPOS.npc ?? []).filter(c => c.soMestre).map(c => c.id);
    expect(marcados).toEqual(["tier", "summary"]);
  });
  it("nunca viram chave liberável aos jogadores", () => {
    const chaves = gruposDeChaves(npc).flatMap(g => g.chaves.map(c => c.k));
    expect(chaves).not.toContain("tier"); expect(chaves).not.toContain("summary");
    expect(chaves).toContain("occupation");
  });
});
