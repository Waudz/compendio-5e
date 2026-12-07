// Rolagens de acerto e dano, as mesmas para aventureiros, NPCs, monstros e consultas no combate. Funções puras.
// Danos ALTERNATIVOS ("ou 8 (1d10 + 3) … com duas mãos") são opções separadas: nunca se somam. O que vem depois de "mais" soma à opção;
// quando só a última alternativa traz o "mais", ele vale para todas (redação do SRD).

export type Parcela = { formula: string; tipo: string };
export type OpcaoDeDano = { parcelas: Parcela[]; /** Condição da alternativa, como no texto ("se usada com duas mãos"). */ condicao?: string };
export type AtaqueLido = { bonus: number; dano: OpcaoDeDano[] };
export type Rolagem = { total: number; dados: number[]; modificador: number; texto: string };

const DADOS = /(\d{1,3}d\d{1,3}(?:\s*[+−-]\s*\d{1,3})?)/;
const PARCELA = new RegExp(String.raw`(?:\d+\s*\(\s*${DADOS.source}\s*\)|${DADOS.source}|(\d+))\s+de dano(?:\s+(?:de\s+)?([\p{L}]+(?:\s+não-mágico)?))?`, "gu");

function parcelas(trecho: string): Parcela[] {
  return [...trecho.matchAll(PARCELA)].map(m => ({ formula: (m[1] ?? m[2] ?? m[3]).replace(/\s+/g, "").replace("−", "-"), tipo: m[4] && !["se", "e", "ou", "mais"].includes(m[4]) ? m[4] : "" }));
}

/** Lê o texto traduzido de uma ação do SRD. Devolve nulo quando não é um ataque com bônus de acerto. */
export function lerAtaque(texto: string): AtaqueLido | null {
  const acerto = texto.match(/([+−-]\s*\d{1,3})\s+para atingir/);
  if (!acerto) return null;
  const bonus = Number(acerto[1].replace(/\s+/g, "").replace("−", "-"));
  const inicio = texto.indexOf("Acerto:");
  // só a primeira frase do acerto: dano de efeitos posteriores (salvaguardas, veneno continuado) não entra na rolagem do ataque
  const frase = inicio < 0 ? "" : texto.slice(inicio + 7).split(/\.(?=\s|$)/)[0];
  const alternativas = frase.split(/,?\s+ou\s+(?=\d)/).map(parte => {
    const lidas = parcelas(parte);
    const condicao = parte.match(/\b((?:se|quando|com)\s+(?:usad|empunhad|duas|Bordão|estiver)[^,]*)/i)?.[1]?.trim();
    return { parcelas: lidas, ...(condicao ? { condicao } : {}) };
  }).filter(o => o.parcelas.length);
  const ultima = alternativas[alternativas.length - 1];
  if (alternativas.length > 1 && ultima.parcelas.length > 1 && alternativas.slice(0, -1).every(o => o.parcelas.length === 1))
    for (const o of alternativas.slice(0, -1)) o.parcelas.push(...ultima.parcelas.slice(1));
  return { bonus, dano: alternativas };
}

const sinal = (n: number) => (n < 0 ? `− ${-n}` : `+ ${n}`);
export type ModoD20 = "normal" | "vantagem" | "desvantagem";
/** Rola o d20 do acerto. Com vantagem ou desvantagem rola dois dados e fica com o maior ou o menor; `dados` traz só o dado usado. */
export function rolarAcerto(bonus: number, aleatorio: () => number = Math.random, modo: ModoD20 = "normal"): Rolagem {
  const a = 1 + Math.floor(aleatorio() * 20), b = modo === "normal" ? a : 1 + Math.floor(aleatorio() * 20);
  const d = modo === "vantagem" ? Math.max(a, b) : modo === "desvantagem" ? Math.min(a, b) : a;
  const extra = modo === "normal" ? "" : ` [${modo}: ${a} e ${b}]`;
  return { total: d + bonus, dados: [d], modificador: bonus, texto: `d20 (${d})${extra} ${sinal(bonus)} = ${d + bonus}${d === 20 ? " · 20 natural" : d === 1 ? " · 1 natural" : ""}` };
}

/** Soma as parcelas de UMA opção. No crítico, os dados são rolados em dobro; o modificador, não. */
export function rolarDano(opcao: OpcaoDeDano, critico = false, aleatorio: () => number = Math.random): Rolagem {
  const dados: number[] = [], partes: string[] = [];
  let total = 0, modificador = 0;
  for (const p of opcao.parcelas) {
    const m = p.formula.match(/^(\d+)d(\d+)(?:([+-])(\d+))?$/);
    let soma: number;
    if (!m) soma = Number(p.formula) || 0;
    else {
      const quantos = Number(m[1]) * (critico ? 2 : 1), faces = Number(m[2]), extra = m[3] ? Number(m[4]) * (m[3] === "-" ? -1 : 1) : 0;
      const meus = Array.from({ length: quantos }, () => 1 + Math.floor(aleatorio() * faces));
      dados.push(...meus); modificador += extra;
      soma = Math.max(0, meus.reduce((a, b) => a + b, 0) + extra);
    }
    total += soma;
    partes.push(`${soma}${p.tipo ? ` ${p.tipo}` : ""}`);
  }
  return { total, dados, modificador, texto: `${partes.join(" + ")}${partes.length > 1 ? ` = ${total}` : ""}${critico ? " · crítico" : ""}` };
}

export const formulaDaOpcao = (o: OpcaoDeDano) => o.parcelas.map(p => `${p.formula}${p.tipo ? ` ${p.tipo}` : ""}`).join(" + ");
