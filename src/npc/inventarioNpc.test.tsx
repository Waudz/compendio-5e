// @vitest-environment jsdom
// Integridade do inventário de NPC na demonstração (mesmas regras da 0025): moedas contam como pertences; a coleta é tudo ou nada.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { codexDemo } from "../dev/codexDemo";
import type { Encontro } from "../combate";
import type { ApiLinha } from "../linhaRemota";
import { memoryStorage } from "../testUtils";
import { juntarPertences, pertencesDaFicha, temPertences } from "./pertences";

beforeEach(() => { Object.defineProperty(globalThis, "localStorage", { value: memoryStorage(), configurable: true }); });
afterEach(() => localStorage.clear());

function encontrosFalsos() {
  let linha = { valor: [{ id: "e1", nome: "Emboscada", participantes: [] }] as Encontro[], versao: 1 }, falhar = false;
  const api: ApiLinha<Encontro[]> = {
    carregar: async () => ({ ok: true, data: structuredClone(linha) }),
    salvar: async (_c, valor, esperada) => {
      if (falhar) return { ok: false, tipo: "indisponivel", mensagem: "Sem conexão." };
      if (esperada !== linha.versao) return { ok: false, tipo: "conflito", mensagem: "Mudou." };
      linha = { valor: structuredClone(valor), versao: linha.versao + 1 }; return { ok: true, data: structuredClone(linha) };
    },
  };
  return { api, falhar: (v: boolean) => { falhar = v; }, recompensas: () => linha.valor[0].recompensas ?? [], versao: () => linha.versao };
}

describe("pertences na troca de ficha", () => {
  it("só moedas já são pertences; juntar soma moedas e nunca sobrescreve item", () => {
    expect(temPertences(pertencesDaFicha({ inventory: [], currency: { cp: 0, sp: 0, gp: 25 } }))).toBe(true);
    expect(temPertences(pertencesDaFicha({ inventory: [], currency: { cp: 0, sp: 0, gp: 0 } }))).toBe(false);
    const j = juntarPertences({ items: [{ id: "a", itemId: "x", quantity: 1 }], coins: { gp: 2 } }, { items: [{ id: "a", itemId: "y", quantity: 1 }], coins: { gp: 3, pp: 1 } }, () => "novo");
    expect(j).toEqual({ items: [{ id: "a", itemId: "x", quantity: 1 }, { id: "novo", itemId: "y", quantity: 1 }], coins: { gp: 5, pp: 1 } });
  });
});

describe("coleta de loot", () => {
  async function preparar() {
    const encontros = encontrosFalsos(), api = codexDemo(true, "ca", undefined, encontros.api);
    const id = await api.save("ca", null, 0, { category: "npc", systemId: "dnd5e-2014", title: "Aldric", description: [], fields: {} });
    await api.salvarInventarioNpc!("ca", id, 0, [{ id: "b", itemId: "potion-of-healing", quantity: 3 }], { gp: 10 });
    const coletar = (op: string, versao = encontros.versao()) => api.coletarDoNpc!("ca", id, { item: "b" }, 2, op, { id: "e1", versao, nome: "Poção de cura" });
    return { api, id, encontros, coletar, itens: async () => (await api.lerInventarioNpc!("ca", id)).items };
  }
  it("falha ao salvar o encontro não tira nada do NPC; repetir depois entrega uma vez", async () => {
    const { encontros, coletar, itens } = await preparar();
    encontros.falhar(true);
    await expect(coletar("op-1")).rejects.toThrow(/Nada foi retirado/);
    expect(await itens()).toEqual([{ id: "b", itemId: "potion-of-healing", quantity: 3 }]);
    expect(encontros.recompensas()).toEqual([]);
    encontros.falhar(false);
    await coletar("op-1");
    await coletar("op-1", 1);   // resposta perdida: repetição com a versão antiga
    expect(await itens()).toEqual([{ id: "b", itemId: "potion-of-healing", quantity: 1 }]);
    expect(encontros.recompensas().map(r => [r.id, r.quantidade])).toEqual([["op-1", 2]]);
  });
  it("versão antiga dos encontros recusa a coleta inteira; jogador não coleta", async () => {
    const { coletar, itens, id, encontros } = await preparar();
    await expect(coletar("op-2", 0)).rejects.toThrow(/mudaram em outra sessão/);
    expect((await itens())[0].quantity).toBe(3);
    await expect(codexDemo(false, "ca", undefined, encontros.api).coletarDoNpc!("ca", id, { item: "b" }, 1, "op-3", { id: "e1", versao: 1, nome: "x" })).rejects.toThrow();
  });
});
