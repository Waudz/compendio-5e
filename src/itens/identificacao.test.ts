// Itens mágicos: validação em lote do catálogo e os poucos comportamentos críticos (nome, base, aparência e cálculo).
import { createHash } from "node:crypto";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import dados from "../catalogue/data/srd-2014-items.json";
import { definirCatalogoDaCampanha } from "../catalogue/campanha";
import { parseItemCatalogueFile, type SrdItem } from "../catalogue/item-schema";
import { srdItem } from "../catalogue/srd-2014-items";
import { sheet2014, statistics2014 } from "../criador/regras-2014";
import { completarLinhas, lerItensLoot, linhasPrevistas } from "../loot";
import type { CharacterDraft } from "../rules/character-domain";
import { baseDoItem, bonusMagico, mascaraDe, nomeIdentificado, nomeNaoIdentificado, precisaDeBase, somenteBase } from "./identificacao";

// sha256 dos itens na versão anterior do arquivo: retirando o campo novo, o catálogo é exatamente o de antes
const IMPRESSAO_ORIGINAL = "5481ecf13476c94bbf1ce0b99719b975a25ee6d9ba4c037aafa36429fbb35aa8";

describe("apresentação não identificada dos itens com raridade (341 do legado + Escudo +1, +2 e +3)", () => {
  it("todos têm nome neutro e bases mundanas existentes; os mundanos e o resto dos dados não mudam", () => {
    const arquivo = parseItemCatalogueFile(dados);   // referências de base são validadas aqui
    const magicos = arquivo.items.filter(i => i.raridade !== "mundano");
    expect(magicos).toHaveLength(344);
    expect(magicos.filter(i => !i.naoIdentificado)).toEqual([]);
    expect(arquivo.items.filter(i => i.raridade === "mundano" && i.naoIdentificado)).toEqual([]);
    for (const i of magicos) expect(i.naoIdentificado!.nome, i.id).not.toMatch(/estranh|suspeit|misterios|desconhecid|mágic|\+\d/i);
    expect(arquivo.sha256).toBe(createHash("sha256").update(JSON.stringify(dados.items)).digest("hex"));
    const originais = (dados.items as Record<string, unknown>[]).filter(i => !/^shield-[123]$/.test(String(i.id))).map(({ naoIdentificado: _n, ...i }) => i);
    expect(createHash("sha256").update(JSON.stringify(originais)).digest("hex")).toBe(IMPRESSAO_ORIGINAL);
  });
  it("exemplos aprovados", () => {
    const exemplos: [string, string][] = [["animated-shield", "Escudo"], ["dagger-of-venom", "Adaga"], ["demon-armor", "Armadura de placas"], ["bag-of-devouring", "Bolsa"], ["ring-of-invisibility", "Anel"],
      ["potion-of-poison", "Poção"], ["staff-of-fire", "Cajado"], ["stone-of-good-luck-luckstone", "Pedra"], ["deck-of-many-things", "Baralho"]];
    for (const [id, nome] of exemplos) expect(nomeNaoIdentificado(id), id).toBe(nome);
  });
  it("base fixa é automática; genéricos pedem uma base compatível e compõem o nome", () => {
    expect(baseDoItem("dagger-of-venom")).toBe("dagger");
    expect(precisaDeBase("weapon-1")).toBe(true);
    expect(baseDoItem("weapon-1", "plate-armor")).toBeUndefined();
    expect([nomeNaoIdentificado("weapon-1", "longsword"), nomeIdentificado("weapon-1", "longsword")]).toEqual(["Espada longa", "Espada longa +1"]);
    expect(somenteBase("armor-2", "chain-mail")).toMatchObject({ identificado: true, baseItemId: "chain-mail" });
    expect(bonusMagico("wand-of-the-war-mage-1")).toBe(0);
    // escudo mágico: base automática; Armadura +N não aceita mais escudo, e exemplares antigos continuam valendo
    expect([baseDoItem("shield-1"), precisaDeBase("shield-1"), nomeNaoIdentificado("shield-2"), nomeIdentificado("shield-3", "shield")]).toEqual(["shield", false, "Escudo", "Escudo +3"]);
    expect(baseDoItem("armor-1", "shield")).toBeUndefined();
    expect(nomeIdentificado("armor-1", "shield")).toBe("Escudo +1");
  });
  it("a aparência não leva nome, raridade nem identificador do item; só a base e a imagem original", () => {
    const m = mascaraDe("animated-shield", { comImagem: true });
    expect(m).toMatchObject({ nome: "Escudo", baseItemId: "shield", base: { categoria: "escudo", armadura: { ca: 2 }, imagem: expect.stringMatching(/^itens\/[0-9a-f-]{36}\./) } });
    expect(m.descricao).toBe("As propriedades mágicas deste item ainda não foram identificadas.");
    expect(JSON.stringify(m)).not.toMatch(/animated|animado|rare|very/);
    expect(mascaraDe("animated-shield", { comImagem: false }).base).not.toHaveProperty("imagem");
  });
});

describe("cálculo da ficha", () => {
  const personagem = (inventory: CharacterDraft["inventory"]): CharacterDraft => ({ id: "p", name: "Teste", ruleset: "5e-2014", catalogueVersion: "character-srd-2014-v2",
    baseAbilities: { str: 15, dex: 12, con: 14, int: 10, wis: 12, cha: 8 }, raceId: "hill-dwarf", backgroundId: "acolyte", classId: "fighter", level: 1, decisions: [], inventory, currentHp: 10, temporaryHp: 0, spentResources: {} });
  const item = (itemId: string, baseItemId?: string) => ({ id: itemId, itemId, quantity: 1, equipped: true, origin: "acquired" as const, ...(baseItemId ? { baseItemId } : {}) });
  beforeAll(() => { sheet2014(personagem([])); });
  afterEach(() => definirCatalogoDaCampanha([], []));

  it("escudo +1: não identificado vale como escudo comum; identificado soma o bônus", () => {
    const sem = statistics2014(personagem([])).ac;
    definirCatalogoDaCampanha([{ item: { id: "unid-1", en: "Unidentified", nome: "Escudo", categoria: "escudo", raridade: "mundano", armadura: (srdItem("shield") as SrdItem).armadura }, mascara: true }], []);
    expect(statistics2014(personagem([item("unid-1", "shield")])).ac).toBe(sem + 2);
    expect(statistics2014(personagem([item("armor-1", "shield")])).ac).toBe(sem + 3);
    expect(statistics2014(personagem([item("shield-1")])).ac).toBe(sem + 3);
  });
  it("armadura +2 e arma +1 identificadas aplicam o bônus; base fixa vale sem a base gravada", () => {
    const placas = statistics2014(personagem([item("plate-armor")])).ac;
    expect(statistics2014(personagem([item("armor-2", "plate-armor")])).ac).toBe(placas + 2);
    expect(statistics2014(personagem([item("demon-armor")])).ac).toBe(placas);
    const comum = statistics2014(personagem([item("longsword")])).attacks[0];
    const magica = statistics2014(personagem([item("weapon-1", "longsword")])).attacks[0];
    expect(magica).toMatchObject({ name: "Espada longa +1", bonus: comum.bonus + 1, damageBonus: comum.damageBonus + 1, damage: comum.damage });
  });
});

describe("base definida na preparação do encontro", () => {
  it("é lida, chega à linha de loot (mesmo escolhida depois) e não altera o que já foi distribuído", () => {
    const item = { id: "a", itemId: "weapon-1", nome: "Arma, +1", quantidade: 1 };
    const enc = (baseItemId?: string) => ({ participantes: [], recompensas: lerItensLoot([{ ...item, ...(baseItemId ? { baseItemId } : {}) }])!, atual: { criaturas: [], loot: linhasPrevistas({ participantes: [], recompensas: [item], atual: { criaturas: [] } }) } });
    expect(completarLinhas(enc("longsword"))[0].baseItemId).toBe("longsword");
    const entregue = enc("rapier"); entregue.atual.loot = [{ ...entregue.atual.loot[0], coletada: 1, distribuida: 1 }];
    expect(completarLinhas(entregue)[0].baseItemId).toBeUndefined();
  });
});
