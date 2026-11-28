// O vínculo manda no nome mostrado; sem vínculo (ou sem a 0024) vale o texto da ficha.
import { describe, expect, it } from "vitest";
import { historiaComLugares } from "./lugares";
import { codexDemo } from "../dev/codexDemo";

describe("naturalidade e residência", () => {
  it("o nome vem do vínculo; o que não é vínculo continua texto livre", () => {
    expect(historiaComLugares({ naturalidade: "", residencia: "uma cabana" }, [{ kind: "originates", locationId: "v", title: "Valebruma" }]))
      .toEqual({ naturalidade: "Valebruma", naturalidadeLocal: "v", residencia: "uma cabana" });
    expect(historiaComLugares({ naturalidade: "longe" }, null)).toEqual({ naturalidade: "longe" });
  });
  it("na demonstração, o jogador só escolhe local visível e o mestre vê o vínculo na página do local", async () => {
    const guarda = new Map<string, string>();
    globalThis.localStorage = { getItem: (k: string) => guarda.get(k) ?? null, setItem: (k: string, v: string) => void guarda.set(k, v), removeItem: (k: string) => void guarda.delete(k) } as Storage;
    const mestre = codexDemo(true, "ca"), jogador = codexDemo(false, "ca");
    const vila = await mestre.save("ca", null, 0, { category: "location", systemId: "dnd5e-2014", title: "Valebruma", description: [], fields: { type: "Vila" } });
    await expect(jogador.definirLugar!("ca", "pc", "originates", vila)).rejects.toThrow(/não está disponível/);
    await mestre.reveal("ca", vila, 1, { visible: true, revealed: ["name"] });
    await jogador.definirLugar!("ca", "pc", "originates", vila);
    expect(await jogador.lugares!("ca", "pc")).toEqual([{ kind: "originates", locationId: vila, title: "Valebruma" }]);
    await jogador.definirLugar!("ca", "pc", "originates", null);
    expect(await jogador.lugares!("ca", "pc")).toEqual([]);
  });
});
