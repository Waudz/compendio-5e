// @vitest-environment jsdom
// Inventário de NPC: adicionar, coletar uma única vez e não gravar por cima de versão antiga (demonstração, mesmas regras da 0025).
import { afterEach, describe, expect, it } from "vitest";
import { codexDemo } from "../dev/codexDemo";
import { memoryStorage } from "../testUtils";

afterEach(() => localStorage.clear());
describe("inventário de NPC", () => {
  it("coleta retira uma vez só, mesmo repetida; versão antiga não sobrescreve", async () => {
    if (!globalThis.localStorage?.setItem) Object.defineProperty(globalThis, "localStorage", { value: memoryStorage(), configurable: true });
    const api = codexDemo(true, "ca");
    const id = await api.save("ca", null, 0, { category: "npc", systemId: "dnd5e-2014", title: "Aldric", description: [], fields: {} });
    await api.salvarInventarioNpc!("ca", id, 0, [{ id: "b", itemId: "potion-of-healing", quantity: 3 }], { gp: 10 });
    await expect(api.salvarInventarioNpc!("ca", id, 0, [], {})).rejects.toThrow(/Outra sessão/);
    await api.retirarDoNpc!("ca", id, { item: "b" }, 2, "op-1");
    await api.retirarDoNpc!("ca", id, { item: "b" }, 2, "op-1");
    expect((await api.lerInventarioNpc!("ca", id)).items).toEqual([{ id: "b", itemId: "potion-of-healing", quantity: 1 }]);
    await expect(api.retirarDoNpc!("ca", id, { item: "b" }, 2, "op-2")).rejects.toThrow(/não tem mais/);
    await expect(codexDemo(false, "ca").lerInventarioNpc!("ca", id)).rejects.toThrow();
  });
});
