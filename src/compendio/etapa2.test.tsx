// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { DescobertasRelacionadas, descobertasDe } from "./descobertasRelacionadas";
import { montarReferencia, TextoNarrativo } from "./referencias";
import { ehFisico, papeisDoTipo, TIPOS_DESCOBERTA } from "./tiposDescoberta";
import { nomeAparentePadrao } from "./dadosDaCampanha";
import { nomeDaRelacao } from "./relacoes";
import { sintonizarItem, transferirEntre } from "../ficha/inventarioAcoes";
import { concedidosAtivos } from "../ficha/estadoJogo";
import { resolverCapa } from "./imagensDaCampanha";
import { duplicarEncontro, lerEncontros, type Encontro } from "../combate";
import { ajustarDistribuicao } from "../loot";
import { duplicarEstadoAtual } from "../estadoEncontro";
import { idDasRegras, itemParaRegras } from "../catalogue/srd-2014-items";
import { codexDemo } from "../dev/codexDemo";
import type { CharacterDraft, InventoryEntry } from "../rules/character-domain";
import type { CodexLink, Conhecimento } from "./conhecimento";

afterEach(() => { cleanup(); localStorage.clear(); });

const ALDRIC = "11111111-1111-4111-8111-111111111111";
const paragrafo = (text: string) => [{ type: "paragraph", content: [{ type: "text", text }] }];
const doc = (id: string, title: string, type: string, text = ""): Conhecimento => ({ id, title, category: "discovery", systemId: "dnd5e-2014", version: 1, visible: true, fields: { type }, description: paragrafo(text) });
const link = (targetId: string, kind: string, relation: string): CodexLink => ({ id: `${targetId}-${kind}`, targetId, title: targetId, category: "discovery", kind, relation, outgoing: false });

describe("campos por tipo de Descoberta", () => {
  it("só carta e bilhete têm destinatário; textos têm autor; objetos têm criador; informações não têm campo próprio", () => {
    expect(papeisDoTipo("Carta")).toEqual(["author", "recipient"]);
    for (const t of ["Livro", "Diário encontrado", "Documento"]) expect(papeisDoTipo(t)).toEqual(["author"]);
    for (const t of ["Artefato", "Item mágico", "Objeto relevante"]) expect(papeisDoTipo(t)).toEqual(["creator"]);
    expect(papeisDoTipo("Mapa")).toEqual([]);
    for (const t of ["Pista", "Rumor", "Segredo"]) { expect(papeisDoTipo(t)).toEqual([]); expect(ehFisico(t)).toBe(false); }
    expect(papeisDoTipo("Bilhete")).toEqual(["author", "recipient"]);
    expect(TIPOS_DESCOBERTA).toHaveLength(12);
    expect(nomeDaRelacao("originates", "Naturalidade")).toBe("Nasceu em");
  });
});

describe("Documentos relacionados", () => {
  const items = [doc("c1", "Carta A", "Carta", `Encontre ${montarReferencia("Aldric", ALDRIC)} e de novo ${montarReferencia("Aldric", ALDRIC)}.`), doc("c2", "Carta B", "Carta"), doc("n1", "Nota solta", "Documento", montarReferencia("ele", ALDRIC))];
  const links = [link("c1", "author", "Escreveu"), link("c2", "recipient", "Destinatário de")];
  it("agrupa por natureza, uma vez por documento, e remover a menção preserva a autoria", () => {
    expect(descobertasDe(ALDRIC, links, items).map(d => [d.title, d.grupo, d.relacoes.join("·")])).toEqual([
      ["Carta A", "Cartas escritas", "Escreveu·Mencionado em"], ["Carta B", "Cartas recebidas", "Destinatário de"], ["Nota solta", "Outras menções", "Mencionado em"],
    ]);
    const semMencao = [{ ...items[0], description: paragrafo("Sem citação.") }, ...items.slice(1)];
    expect(descobertasDe(ALDRIC, links, semMencao)[0].relacoes).toEqual(["Escreveu"]);
  });
  it("lista direta de cartões, sem expansão, com a quantidade só do que foi recebido, e some quando não há nada acessível", () => {
    const { rerender } = render(<DescobertasRelacionadas id={ALDRIC} links={links} items={items} onOpenContent={() => {}}/>);
    expect(screen.getByRole("heading", { name: "Documentos relacionados (3)" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: /Cartas escritas|Cartas recebidas/ })).toBeNull();
    expect(screen.getByText("Carta A")).toBeTruthy();
    expect(screen.getByText("Carta B")).toBeTruthy();
    // o jogador sem acesso não recebe vínculo nem registro: nada é mostrado nem contado
    rerender(<DescobertasRelacionadas id={ALDRIC} links={[]} items={[]} onOpenContent={() => {}}/>);
    expect(screen.queryByRole("region", { name: "Documentos relacionados" })).toBeNull();
  });
  it("a menção é link só para quem pode ver o registro, e usa o ID estável", () => {
    const abertos: unknown[] = [];
    const { unmount } = render(<TextoNarrativo texto={montarReferencia("O Corvo", ALDRIC)} rows={[]} onAbrir={s => abertos.push(s)}/>);
    expect(screen.queryByRole("button", { name: "O Corvo" })).toBeNull();
    expect(document.body.textContent).toContain("O Corvo");
    unmount();
    render(<TextoNarrativo texto={montarReferencia("O Corvo", ALDRIC)} rows={[{ id: ALDRIC, spec: { kind: "registro", ref: ALDRIC, title: "Aldric" } } as never]} onAbrir={s => abertos.push(s)}/>);
    fireEvent.click(screen.getByRole("button", { name: "O Corvo" }));
    expect(abertos).toEqual([expect.objectContaining({ kind: "registro", ref: ALDRIC })]);
  });
});

describe("gravação da Descoberta (demonstração da 0027)", () => {
  it("a física nasce com objeto e a informativa não; autoria vira vínculo único com inversa; o jogador não recebe nada do oculto", async () => {
    const codex = codexDemo(true, "ca");
    const npc = await codex.save("ca", null, 0, { category: "npc", systemId: "dnd5e-2014", title: "Aldric", fields: {} });
    const data = (title: string, type: string) => ({ category: "discovery" as const, systemId: "dnd5e-2014", title, fields: { type, recipient: "Um velho amigo" } });
    const objeto = { definitionId: "custom-desc-carta-x", definition: { id: "custom-desc-carta-x", nome: "Carta" }, sheet: [] };
    const carta = await codex.salvarDescoberta!("ca", null, 0, data("Carta", "Carta"), { object: objeto, people: { author: npc } });
    await codex.salvarDescoberta!("ca", carta, (await codex.list("ca")).find(e => e.id === carta)!.version, data("Carta", "Carta"), { object: objeto, people: { author: npc } });
    expect((await codex.definitions!("ca")).map(d => d.definitionId)).toEqual(["custom-desc-carta-x"]);
    expect(await codex.links("ca", npc)).toEqual([expect.objectContaining({ relation: "Escreveu", targetId: carta })]);
    expect(await codexDemo(false, "ca").objetos!("ca")).toEqual([]);
    expect(await codexDemo(false, "ca").list("ca")).toEqual([]);
    await expect(codexDemo(false, "ca").definirImagemPadrao!("ca", "Carta", "data:image/webp;base64,AA==")).rejects.toThrow();
  });
});

const entrada = (id: string, itemId: string, extra: Partial<InventoryEntry> = {}): InventoryEntry => ({ id, itemId, quantity: 1, equipped: false, origin: "acquired", ...extra });
const ficha = (inventory: InventoryEntry[]) => ({ name: "A", inventory, play: undefined }) as unknown as CharacterDraft;

describe("sintonização e base mundana", () => {
  it("limite de três, sem cópia repetida, encerra, e não acompanha a transferência", () => {
    let d = ficha(["cloak-of-protection", "amulet-of-health", "boots-of-speed", "headband-of-intellect"].map((x, i) => entrada("i" + i, x)).concat(entrada("dup", "cloak-of-protection"), entrada("m", "unid-" + "a".repeat(32)), entrada("comum", "longsword")));
    const sintonizar = (id: string, ativa = true) => { const r = sintonizarItem(d, id, ativa, () => "novo"); if (r.ok) d = r.draft; return r.ok ? "" : r.erro; };
    expect(sintonizar("i0")).toBe("");
    expect(sintonizar("dup")).toMatch(/duas cópias/);
    expect(sintonizar("m")).toMatch(/Identifique/);
    expect(sintonizar("comum")).toMatch(/não exige/);
    sintonizar("i1"); sintonizar("i2");
    expect(sintonizar("i3")).toMatch(/Limite de 3/);
    sintonizar("i2", false);
    expect(sintonizar("i3")).toBe("");
    const t = transferirEntre(d, ficha([]), "i0", 1, "B", () => "x");
    expect(t.ok && t.destino.inventory[0].attuned).toBeUndefined();
  });
  it("o item mágico sem números usa os da base mundana, com o próprio nome", () => {
    const e = entrada("a", "flame-tongue", { baseItemId: "longsword" });
    expect(idDasRegras(e)).toBe("longsword");
    expect(itemParaRegras(e)?.arma?.dano?.dado).toBe("1d8");
    expect(itemParaRegras(e)?.nome).not.toBe("Espada longa");
    expect(idDasRegras(entrada("b", "longsword", { baseItemId: "dagger" }))).toBe("longsword");
  });
  it("o nome aparente sugerido não revela o item", () => {
    expect(nomeAparentePadrao("Anel de Proteção")).toBe("Anel desconhecido");
    expect(nomeAparentePadrao("Espada Língua de Fogo")).toBe("Espada desconhecida");
    expect(nomeAparentePadrao("Bola de cristal")).toBe("Item desconhecido");
  });
});

describe("imagens, benefícios e loot", () => {
  it("o registro manual não desfaz o que foi para um inventário, e a marca sobrevive à leitura", () => {
    const enc = { id: "e", nome: "E", participantes: [], atual: { criaturas: [], loot: [{ id: "g|a", lootId: "a", origem: { tipo: "recompensa" as const }, nome: "Ouro", quantidade: 10, coletada: 6, distribuida: 6, entregue: 4 }] } } as Encontro;
    expect(ajustarDistribuicao(enc, "g|a", -2).atual!.loot![0].distribuida).toBe(4);
    expect(ajustarDistribuicao(enc, "g|a", -3)).toBe(enc);
    expect(lerEncontros(JSON.stringify([enc]))[0].atual!.loot![0].entregue).toBe(4);
  });
  it("desativada é diferente de original; Nenhuma, capa própria do mapa e imagem do item têm cada uma a sua regra", () => {
    const original = resolverCapa({ tipo: "Carta" }, {});
    expect(original).toEqual({ padrao: expect.any(String) });
    expect(resolverCapa({ tipo: "Carta" }, { Carta: "data:image/webp;base64,AA==" })).toEqual({ padrao: "data:image/webp;base64,AA==" });
    expect(resolverCapa({ tipo: "Carta" }, { Carta: "nenhuma" })).toBeNull();
    expect(resolverCapa({ tipo: "Carta", coverType: "nenhuma" }, {})).toBeNull();
    expect(resolverCapa({ tipo: "Carta", coverType: "Livro" }, { Carta: "nenhuma" })).toEqual({ padrao: expect.any(String) });
    expect(resolverCapa({ tipo: "Carta", imagePath: "a/b/c", coverType: "nenhuma" }, {})).toMatchObject({ arquivo: "a/b/c" });
    // num mapa o arquivo principal é o mapa: a capa é outra
    expect(resolverCapa({ tipo: "Mapa", imagePath: "o/mapa/real" }, {})).toEqual({ padrao: expect.any(String) });
    expect(resolverCapa({ tipo: "Mapa", imagePath: "o/mapa/real", coverPath: "a/capa/x" }, {})).toMatchObject({ arquivo: "a/capa/x" });
    // mapa antigo: a figura ficou só como capa, é o próprio mapa e o cartão usa a imagem padrão do tipo
    expect(resolverCapa({ tipo: "Mapa", coverPath: "a/mapa/antigo" }, {})).toEqual({ padrao: expect.any(String) });
  });
  it("benefício preso a item espera identificação e sintonização", () => {
    const estado = { concedidos: [{ id: "c", tipo: "habilidade", nome: "Bônus", origem: "Mestre", itemInstancia: "x" }] } as unknown as Parameters<typeof concedidosAtivos>[1];
    const com = (itemId: string, attuned?: boolean) => concedidosAtivos({ inventory: [{ id: "x", itemId, equipped: true, attuned }] }, estado).length;
    expect(com("unid-" + "a".repeat(32))).toBe(0);
    expect(com("cloak-of-protection")).toBe(0);
    expect(com("cloak-of-protection", true)).toBe(1);
    expect(com("longsword")).toBe(1);
  });
  it("duplicar um encontro não copia Descobertas, na preparação nem no estado atual", () => {
    const carta = { id: "l1", nome: "Carta", quantidade: 1, descobertaId: "descoberta-unica" }, ouro = { id: "l2", nome: "Ouro", quantidade: 5 };
    const enc: Encontro = { id: "e", nome: "Emboscada", recompensas: [carta, ouro], recipientes: [{ id: "r", nome: "Baú", itens: [carta, ouro] }],
      participantes: [{ id: "p", nome: "Goblin", quantidade: 2, loot: [carta, ouro], individuais: { "1": { loot: [carta] } } }],
      atual: { criaturas: [], loot: [{ id: "g|l1", lootId: "l1", origem: { tipo: "recompensa" }, nome: "Carta", quantidade: 1, coletada: 0, distribuida: 0, descobertaId: "descoberta-unica" }] } };
    for (const copia of [duplicarEncontro(enc), duplicarEstadoAtual(enc)]) expect(JSON.stringify(copia)).not.toContain("descoberta-unica");
    expect(JSON.stringify(duplicarEncontro(enc))).toContain("Ouro");
    expect(lerEncontros(JSON.stringify([enc]))[0].atual?.loot?.[0].descobertaId).toBe("descoberta-unica");
    expect(lerEncontros(JSON.stringify([enc]))[0].participantes[0].loot?.[0].descobertaId).toBe("descoberta-unica");
  });
});

