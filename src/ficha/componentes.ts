// Componentes de magia e mãos ocupadas (D&D 2014), sobre o MESMO equipamento do inventário.
import type { Concedido } from "./estadoJogo";
import { idDasRegras, srdItem } from "../catalogue/srd-2014-items";

export type Componentes = { v: boolean; s: boolean; m: boolean; material?: string; custoso: boolean; consumido?: boolean };
export function componentesDe(detalhes: string): Componentes {
  const achado = /Componentes:\s*([VSM, ]+)(?:\(([^)]*(?:\([^)]*\))?[^)]*)\))?/.exec(detalhes);
  const letras = new Set((achado?.[1] ?? "").split(",").map(x => x.trim()));
  const material = achado?.[2];
  const custoso = !!material && /\d\s*(gp|po|pp|sp|cp|pc|ep|pe|pl)\b|worth|no valor de|no mínimo.+valor/i.test(material);
  const consumido = !!material && /consum/i.test(material) && !/(?:not|n[aã]o) (?:be )?consum/i.test(material);
  return { v: letras.has("V"), s: letras.has("S"), m: letras.has("M"), material, custoso, consumido };
}

type Equipado = { itemId: string; baseItemId?: string; equipped: boolean };
const curto = (id: string) => id.split("/").pop()!;
const FOCOS_ARCANOS = new Set(["crystal", "orb", "rod", "staff", "wand"]);
const FOCOS_DRUIDICOS = new Set(["wooden-staff", "yew-wand", "totem", "sprig-of-mistletoe"]);
const FOCOS_SAGRADOS = new Set(["reliquary"]);
const FOCOS_DE_MAO = new Set([...FOCOS_ARCANOS, ...FOCOS_DRUIDICOS, ...FOCOS_SAGRADOS]);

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
  const gestosComArmaOuEscudo = conjuradorDeGuerra && emMaos.every(e => e.item?.arma || e.item?.armadura?.categoria === "shield");
  if (!c.m && gestosComArmaOuEscudo) return null;
  const devoto = classes.some(x => x === "cleric" || x === "paladin");
  const arcano = classes.some(x => x === "sorcerer" || x === "warlock" || x === "wizard");
  const druida = classes.includes("druid");
  const componenteObrigatorio = c.custoso || c.consumido;
  if (c.m && !componenteObrigatorio) {
    const focoNaMao = equipados.some(e => (arcano && FOCOS_ARCANOS.has(e.id)) ||
      (druida && FOCOS_DRUIDICOS.has(e.id)) || (devoto && FOCOS_SAGRADOS.has(e.id)));
    const simboloNoEscudo = devoto && escudo && inventario.some(i => curto(i.itemId) === "emblem");
    if (focoNaMao || simboloNoEscudo) return null;
    if ((!c.s || gestosComArmaOuEscudo) && devoto && equipados.some(e => e.id === "amulet")) return null;
  }
  return `As duas mãos estão ocupadas e esta magia pede ${c.m ? (componenteObrigatorio ? "o componente material em mãos" : "componente material ou foco") : "uma mão livre para os gestos"}. Guarde uma arma ou o escudo no Inventário.`;
}
