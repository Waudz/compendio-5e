/** Valores derivados das características de classe (SRD 5.1, 2014), calculados num só lugar para a ficha, o criador e a Iniciativa.
 *  Fonte: `classSpecific` do nível da classe no catálogo. Nada aqui lê o texto descritivo das habilidades. */
export type Atributos = { str: number; dex: number; con: number; int: number; wis: number; cha: number };
export type ClasseEspecifica = Record<string, unknown> | undefined;

const mod = (v: number) => Math.floor((v - 10) / 2);
const num = (v: unknown) => (typeof v === "number" ? v : 0);
const dados = (v: unknown) => { const o = v as { diceCount?: number; diceValue?: number } | undefined; return o?.diceCount && o?.diceValue ? `${o.diceCount}d${o.diceValue}` : null; };

export type AtaqueDesarmado = { nome: string; bonus: number; dado: string; bonusDano: number; tipo: string; atributo: "str" | "dex"; magico: boolean; artesMarciais: boolean };

/** Ataque desarmado: todo personagem é proficiente. Sem Artes Marciais o golpe causa 1 + Força de dano contundente (sem dado); o monge usa o dado de
 *  Artes Marciais e pode trocar Força por Destreza (vale o maior modificador). Golpes de monge são mágicos para superar resistências a partir do nível 6. */
export function ataqueDesarmado(a: Atributos, prof: number, classId: string, nivel: number, especifica: ClasseEspecifica): AtaqueDesarmado {
  const monge = classId === "monk" && nivel >= 1, die = monge ? dados(especifica?.martialArts) : null;
  const forca = mod(a.str), destreza = mod(a.dex);
  if (monge && die) {
    const atributo = destreza > forca ? "dex" : "str", m = Math.max(forca, destreza);
    return { nome: "Ataque desarmado", bonus: m + prof, dado: die, bonusDano: m, tipo: "contundente", atributo, magico: nivel >= 6, artesMarciais: true };
  }
  return { nome: "Ataque desarmado", bonus: forca + prof, dado: "—", bonusDano: 1 + forca, tipo: "contundente", atributo: "str", magico: false, artesMarciais: false };
}

export type ValorDeClasse = { chave: string; rotulo: string; valor: string; detalhe?: string };

/** Números de classe que a mesa consulta o tempo todo (CD de Chi, Ataque Furtivo, Fúria, Inspiração de Bardo, ataques por ação). */
export function valoresDeClasse(classId: string, nivel: number, a: Atributos, prof: number, especifica: ClasseEspecifica): ValorDeClasse[] {
  const v: ValorDeClasse[] = [], e = especifica ?? {};
  const ataquesPorAcao = 1 + (classId === "fighter" ? num(e.extraAttacks) : ["barbarian", "monk", "paladin", "ranger"].includes(classId) && nivel >= 5 ? 1 : 0);
  if (ataquesPorAcao > 1) v.push({ chave: "ataques-por-acao", rotulo: "Ataques por ação Atacar", valor: String(ataquesPorAcao) });
  if (classId === "monk" && nivel >= 2) v.push({ chave: "cd-ki", rotulo: "CD de Chi", valor: String(8 + prof + mod(a.wis)), detalhe: "8 + proficiência + Sabedoria" });
  if (classId === "rogue") { const d = dados(e.sneakAttack); if (d) v.push({ chave: "furtivo", rotulo: "Ataque Furtivo", valor: d, detalhe: "1 vez por turno, com vantagem ou aliado adjacente ao alvo" }); }
  if (classId === "barbarian" && num(e.rageDamageBonus) > 0) v.push({ chave: "furia-dano", rotulo: "Dano da Fúria", valor: `+${num(e.rageDamageBonus)}`, detalhe: "armas de Força" });
  if (classId === "bard" && num(e.bardicInspirationDie) > 0) v.push({ chave: "inspiracao", rotulo: "Inspiração de Bardo", valor: `d${num(e.bardicInspirationDie)}` });
  return v;
}
