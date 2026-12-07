// Componentes de magia e mãos ocupadas (D&D 2014), sobre o MESMO equipamento do inventário.
import type { Concedido } from "./estadoJogo";
import { idDasRegras, srdItem } from "../catalogue/srd-2014-items";

export type Componentes = { v: boolean; s: boolean; m: boolean; material?: string; custoso: boolean };
export function componentesDe(detalhes: string): Componentes {
  const achado = /Componentes:\s*([VSM, ]+)(?:\(([^)]*(?:\([^)]*\))?[^)]*)\))?/.exec(detalhes);
  const letras = new Set((achado?.[1] ?? "").split(",").map(x => x.trim()));
  const material = achado?.[2];
  return { v: letras.has("V"), s: letras.has("S"), m: letras.has("M"), material, custoso: !!material && /\d\s*(gp|po)\b|worth|consum/i.test(material) };
}

type Equipado = { itemId: string; baseItemId?: string; equipped: boolean };
const curto = (id: string) => id.split("/").pop()!;
const FOCOS_DE_MAO = new Set(["crystal", "orb", "rod", "staff", "wand", "quarterstaff", "wooden-staff", "yew-wand", "totem", "sprig-of-mistletoe", "reliquary"]);

/** Talento concedido pelo mestre, inclusive em fichas que já usam o nome em inglês. */
export const temConjuradorDeGuerra = (concedidos: readonly Concedido[]) => concedidos.some(c =>
  c.tipo === "talento" && /^(conjurador de guerra|war caster)$/.test(c.nome.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR")));

/** Motivo (em português) para a conjuração não ser possível com o que está nas mãos; null quando pode. */
export function impedimentoDasMaos(c: Componentes, inventario: readonly Equipado[], classes: readonly string[], conjuradorDeGuerra = false): string | null {
  if (!c.s && !c.m) return null;   // só verbal: as mãos não importam
  const equipados = inventario.filter(i => i.equipped).map(i => ({ id: curto(i.itemId), item: srdItem(idDasRegras(i)) }));
  const escudo = equipados.some(e => e.item?.armadura?.categoria === "shield");
  const emMaos = equipados.filter(e => e.item?.arma || e.item?.armadura?.categoria === "shield" || FOCOS_DE_MAO.has(e.id));
  if (emMaos.length < 2) return null;   // sobra uma mão (arma de duas mãos pode ser segurada com uma enquanto se conjura)
  if (conjuradorDeGuerra && !c.m && emMaos.every(e => e.item?.arma || e.item?.armadura?.categoria === "shield")) return null;
  const devoto = classes.some(x => x === "cleric" || x === "paladin");
  const focoNaMao = equipados.some(e => FOCOS_DE_MAO.has(e.id)) || (devoto && escudo && inventario.some(i => curto(i.itemId) === "emblem"));
  if (c.m && !c.custoso) {
    if (focoNaMao) return null;   // a mão do foco também faz os gestos desta magia
    if (!c.s && devoto && equipados.some(e => e.id === "amulet")) return null;
  }
  return `As duas mãos estão ocupadas e esta magia pede ${c.m ? (c.custoso ? "o componente material em mãos" : "componente material ou foco") : "uma mão livre para os gestos"}. Guarde uma arma ou o escudo no Inventário.`;
}
