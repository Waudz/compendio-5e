// Equipamento inicial da criação: o inventário acompanha as escolhas, sem confirmação intermediária. Os itens têm IDs estáveis
// (prefixo starting-choice:), então trocar de alternativa substitui só o que veio dela e nunca duplica.
import type { CharacterDraft, InventoryEntry } from "../rules/character-domain";
import { srdItem } from "../catalogue/srd-2014-items";
import { canonicalItem2014, decide2014, equipment2014, equipmentRequirement2014, grantBackground2014, origemEntregue2014, pacoteDaOrigem2014, removerOrigem2014, selected2014, type Component } from "./regras-2014";

const PREFIXO = "starting-choice:character-2014:";

export const ROTULO_CATEGORIA: Record<string, [um: string, varios: string, genero: "f" | "m"]> = {
  "martial-weapons": ["arma marcial", "armas marciais", "f"],
  "simple-weapons": ["arma simples", "armas simples", "f"],
  "martial-melee-weapons": ["arma marcial corpo a corpo", "armas marciais corpo a corpo", "f"],
  "simple-melee-weapons": ["arma simples corpo a corpo", "armas simples corpo a corpo", "f"],
  "musical-instruments": ["instrumento musical", "instrumentos musicais", "m"],
  "holy-symbols": ["símbolo sagrado", "símbolos sagrados", "m"],
  "arcane-foci": ["foco arcano", "focos arcanos", "m"],
  "druidic-foci": ["foco druídico", "focos druídicos", "m"],
};
export const rotuloCategoria = (categoria: string, quantos = 1): string => {
  const [um, varios, genero] = ROTULO_CATEGORIA[categoria] ?? ["item à escolha", "itens à escolha", "m"];
  if (quantos === 1) return `${genero === "f" ? "uma" : "um"} ${um}`;
  return `${quantos === 2 ? (genero === "f" ? "duas" : "dois") : quantos} ${varios}`;
};
export const nomeDoItemInicial = (id: string) => srdItem(canonicalItem2014(id) ?? "")?.nome ?? srdItem(id)?.nome ?? id;
/** "Uma arma marcial e escudo", "5 × Azagaia". */
export function rotuloDaAlternativa(itens: Component[]): string {
  const partes = itens.map(c => c.item
    ? ((c.quantity ?? 1) > 1 ? `${c.quantity} × ${nomeDoItemInicial(c.item)}` : nomeDoItemInicial(c.item))
    : rotuloCategoria(c.category!, c.count ?? 1));
  for (let i = 1; i < partes.length; i++) if (!/^d/.test(partes[i])) partes[i] = partes[i].charAt(0).toLocaleLowerCase("pt-BR") + partes[i].slice(1);
  const texto = partes.length > 1 ? `${partes.slice(0, -1).join(", ")} e ${partes[partes.length - 1]}` : partes[0] ?? "";
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export const alternativaEscolhida = (d: CharacterDraft, grupo: number): number => Number(selected2014(d, "equipment-" + grupo)[0] ?? 0);
export const chaveDaVaga = (grupo: number, parte: number, n: number) => `equipment-${grupo}-${parte}-${n}`;

function componentes(d: CharacterDraft, grupo: number, itens: Component[]) {
  return itens.flatMap((c, i) => c.item
    ? [{ itemId: canonicalItem2014(c.item) ?? "", quantity: c.quantity ?? 1 }]
    : Array.from({ length: c.count ?? 1 }, (_, n) => ({ itemId: selected2014(d, chaveDaVaga(grupo, i, n))[0] ?? "", quantity: 1 })));
}
/** O que a classe entrega com as escolhas atuais (pacotes já abertos em itens) e quantas vagas faltam. */
export function equipamentoDaClasse(d: CharacterDraft): { itens: { itemId: string; quantity: number }[]; faltam: number } {
  const config = equipment2014(d);
  const lista = [
    ...componentes(d, -1, config.startingEquipment),
    ...config.startingChoices.flatMap((g, i) => {
      const opcao = g.options[alternativaEscolhida(d, i)] ?? g.options[0];
      return equipmentRequirement2014(d, opcao.requires) ? componentes(d, i, opcao.items) : [{ itemId: "", quantity: 1 }];
    }),
  ];
  const totais = new Map<string, number>();
  for (const c of lista.filter(c => c.itemId)) {
    const pacote = srdItem(c.itemId)?.pacote;
    for (const item of pacote ? pacote.map(p => ({ itemId: p.id, quantity: p.qtd * c.quantity })) : [c]) totais.set(item.itemId, (totais.get(item.itemId) ?? 0) + item.quantity);
  }
  return { itens: [...totais].map(([itemId, quantity]) => ({ itemId, quantity })), faltam: lista.filter(c => !c.itemId).length };
}

/** Equipamento inicial vindo de outra fonte (ficha antiga ou já usada): não conceder por cima. */
export const temEquipamentoDeOutraFonte = (d: CharacterDraft) =>
  d.inventory.some(i => i.origin === "starting" && !i.id.startsWith("background-") && !i.id.startsWith(PREFIXO));

/** Iguala o inventário às escolhas atuais da classe; o que estava equipado continua equipado. Devolve o mesmo objeto se nada muda. */
export function sincronizarEquipamentoDaClasse(d: CharacterDraft): CharacterDraft {
  if (temEquipamentoDeOutraFonte(d)) return d;
  const { itens, faltam } = equipamentoDaClasse(d);
  const antigos = d.inventory.filter(i => i.id.startsWith(PREFIXO));
  const novos: InventoryEntry[] = itens.map(({ itemId, quantity }) => {
    const antes = antigos.find(a => a.itemId === itemId);
    return antes ? { ...antes, quantity } : { id: PREFIXO + "confirmed:" + itemId, itemId, quantity, origin: "starting", equipped: false };
  });
  const iguais = antigos.length === novos.length && novos.every(n => antigos.some(a => a.id === n.id && a.quantity === n.quantity));
  const aceito = selected2014(d, "equipment-accepted").includes("yes"), completo = faltam === 0;
  if (iguais && aceito === completo) return d;
  const proximo = iguais ? d : { ...d, inventory: [...d.inventory.filter(i => !i.id.startsWith(PREFIXO)), ...novos] };
  return completo
    ? decide2014(proximo, "equipment-accepted", ["yes"])
    : { ...proximo, decisions: proximo.decisions.filter(x => x.id !== "equipment-accepted") };
}

export const simboloDaOrigem = (d: CharacterDraft): string => {
  const atual = d.inventory.find(x => x.id === "background-acolyte:symbol")?.itemId;
  return ["amulet", "emblem", "reliquary"].find(s => canonicalItem2014("srd51:item/" + s) === atual) ?? "amulet";
};
/** Origens cujo equipamento inclui a ferramenta escolhida como proficiência (PHB 2014). */
const ENTREGA_A_FERRAMENTA = ["entertainer", "guild-artisan", "folk-hero", "soldier"];
export const origemIncluiFerramenta = (id: string) => ENTREGA_A_FERRAMENTA.includes(id);
const ID_FERRAMENTA = "background-ferramenta";
function comFerramentaDaOrigem(d: CharacterDraft): CharacterDraft {
  const escolha = selected2014(d, "background-tool")[0]?.replace(/^tool:/, "");
  const itemId = escolha && origemIncluiFerramenta(pacoteDaOrigem2014(d)) && d.backgroundId !== "custom" && srdItem(escolha) ? escolha : null;
  const atual = d.inventory.find(i => i.id === ID_FERRAMENTA);
  if ((atual?.itemId ?? null) === itemId) return d;
  const resto = d.inventory.filter(i => i.id !== ID_FERRAMENTA);
  return { ...d, inventory: itemId ? [...resto, { id: ID_FERRAMENTA, itemId, quantity: 1, equipped: false, origin: "starting" }] : resto };
}
/** Equipamento e moedas da origem entram sozinhos; trocar de origem retira os anteriores antes. */
export function sincronizarOrigem(d: CharacterDraft, simbolo = simboloDaOrigem(d)): CharacterDraft {
  const entregue = origemEntregue2014(d);
  try {
    return comFerramentaDaOrigem(grantBackground2014(entregue && entregue.pacote !== pacoteDaOrigem2014(d) ? removerOrigem2014(d) : d, simbolo));
  } catch {
    return d; // símbolo inicial já alterado no inventário: mantém o que está na ficha
  }
}

type Tipo = "armadura" | "escudo" | "arma";
export const tipoEquipavel = (itemId: string): Tipo | null => {
  const item = srdItem(itemId);
  if (item?.armadura) return item.armadura.categoria === "shield" ? "escudo" : "armadura";
  return item?.arma ? "arma" : null;
};
const maos = (itemId: string) => (tipoEquipavel(itemId) === "escudo" ? 1 : tipoEquipavel(itemId) === "arma" ? (srdItem(itemId)?.arma?.propriedades?.includes("two-handed") ? 2 : 1) : 0);
/** Equipa respeitando uma armadura, um escudo e duas mãos; recusa em vez de desequipar armas sem avisar. */
export function alternarEquipado(d: CharacterDraft, instancia: string): { draft: CharacterDraft; erro?: string } {
  const alvo = d.inventory.find(i => i.id === instancia), tipo = alvo && tipoEquipavel(alvo.itemId);
  if (!alvo || !tipo) return { draft: d };
  const ligar = !alvo.equipped;
  const inventory = d.inventory.map(i => i.id === instancia ? { ...i, equipped: ligar }
    : ligar && tipo !== "arma" && tipoEquipavel(i.itemId) === tipo ? { ...i, equipped: false } : i);
  if (ligar && inventory.filter(i => i.equipped).reduce((n, i) => n + maos(i.itemId), 0) > 2) return { draft: d, erro: "Não há mãos livres. Desequipe uma arma ou o escudo antes." };
  return { draft: { ...d, inventory } };
}
export const maosOcupadas = (d: CharacterDraft) => d.inventory.filter(i => i.equipped).reduce((n, i) => n + maos(i.itemId), 0);
