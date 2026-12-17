// Início da campanha: funções puras e contratos de dados. Sem React, sem rede.
// O Diário e os Personagens ainda não têm persistência (migração 0005 é só proposta): estes contratos definem
// o que o Início espera receber, para que a integração futura seja só ligar uma fonte real. Nada aqui inventa dados.
import type { Res, Role } from "./campaigns";

/** Calendário de Harptos (Forgotten Realms): 12 meses de 30 dias e festividades entre eles, que não têm dia. */
export const HARPTOS_MESES = ["Hammer", "Alturiak", "Ches", "Tarsakh", "Mirtul", "Kythorn", "Flamerule", "Eleasis", "Eleint", "Marpenoth", "Uktar", "Nightal"] as const;
/** Nome e posição no ano (entre os números dos meses). */
export const FESTAS_HARPTOS = {
  midwinter: ["Midwinter", 1.5], greengrass: ["Greengrass", 4.5], midsummer: ["Midsummer", 7.4], shieldmeet: ["Shieldmeet", 7.6],
  highharvestide: ["Highharvestide", 9.5], "festival-da-lua": ["Festival da Lua", 11.5],
} as const;
export type FestaHarptos = keyof typeof FESTAS_HARPTOS;
export type DataHarptos = { ano: number; dia?: number; mes?: number; festa?: FestaHarptos };
export const ehFesta = (v: unknown): v is FestaHarptos => typeof v === "string" && Object.prototype.hasOwnProperty.call(FESTAS_HARPTOS, v);
/** Shieldmeet só acontece a cada quatro anos. */
export const anoDeShieldmeet = (ano: number) => ano % 4 === 0;
/** Meses (valor "1" a "12") e festividades, em ordem cronológica. */
export const OPCOES_DE_MES: readonly { valor: string; rotulo: string; festa: boolean }[] = [
  ...HARPTOS_MESES.map((rotulo, i) => ({ valor: String(i + 1), rotulo: rotulo as string, festa: false, posicao: i + 1 })),
  ...Object.entries(FESTAS_HARPTOS).map(([valor, [rotulo, posicao]]) => ({ valor, rotulo: rotulo as string, festa: true, posicao })),
].sort((a, b) => a.posicao - b.posicao).map(({ valor, rotulo, festa }) => ({ valor, rotulo, festa }));
/** Para ordenar entradas: ano, posição no ano e dia. */
export const ordemDaData = (d: DataHarptos) => d.ano * 10000 + (d.festa ? Math.round(FESTAS_HARPTOS[d.festa][1] * 100) : (d.mes ?? 0) * 100 + (d.dia ?? 0));

/** "3 de Nightal, 1491 DR" ou "Festival da Lua, 1491 DR". Data ausente, fora do intervalo ou malformada => null (nunca texto inventado). */
export function formatarDataHarptos(d: Partial<DataHarptos> | null | undefined): string | null {
  if (!d || !Number.isInteger(d.ano)) return null;
  const { dia, mes, ano, festa } = d;
  if (festa !== undefined) return ehFesta(festa) && (festa !== "shieldmeet" || anoDeShieldmeet(ano!)) ? `${FESTAS_HARPTOS[festa][0]}, ${ano} DR` : null;
  if (![dia, mes].every(n => Number.isInteger(n)) || mes! < 1 || mes! > 12 || dia! < 1 || dia! > 30) return null;
  return `${dia} de ${HARPTOS_MESES[mes! - 1]}, ${ano} DR`;
}

/** Bloco de conteúdo no formato do editor (BlockNote): só os campos que o Início lê. */
export type BlocoTexto = { type?: string; props?: Record<string, unknown>; content?: unknown; children?: unknown };
export type EntradaDiario = {
  id: string; titulo: string;
  /** Número da sessão, quando o mestre o deu à entrada. */ numero?: number | null;
  dataSessao?: DataHarptos | null;
  publicada: boolean;                  // jogadores só veem entradas publicadas/autorizadas
  atualizadaEm: string;                // ISO; desempata a "mais recente"
  conteudo: BlocoTexto[];
};
export type Aventureiro = { /** Dono do personagem, para mostrar o nome do jogador. */ ownerId?: string; /** Ausente = ativo. */ situacao?: import("./cicloPersonagem").Situacao; /** Personagem de quem está olhando. */ meu?: boolean; descricao?:string; /** Nome e alcunha originais, para a pesquisa. */ busca?: string; id: string; nome: string; classe: string; /** Raça, quando quem olha a conhece. */ raca?: string; /** null em personagens guiados: o nível é privado (não consta da identidade pública). */ nivel: number | null; retratoUrl?: string | null; /** Aviso de privacidade, quando quem olha vê algo que a campanha não vê. */ nota?: string; /** Mostrada abaixo do nome, em itálico, quando nome e alcunha são exibidos. */ alcunha?: string };

/** Fontes de dados do Início. Cada uma é opcional: sem fonte, o Início mostra "ainda não disponível" em vez de dados falsos. */
export type FonteDiario = { maisRecente: (campanhaId: string, papel: Role) => Promise<Res<EntradaDiario | null>> };
export type FonteAventureiros = { /** Todos os que o Compêndio preserva, inclusive fora de jogo. */ listarTodos?: (campanhaId: string) => Promise<Res<Aventureiro[]>>; listar: (campanhaId: string) => Promise<Res<Aventureiro[]>> };

const textoInline = (c: unknown): string => {
  if (typeof c === "string") return c;
  if (!Array.isArray(c)) return "";
  return c.map(i => (i && typeof i === "object" && (i as { type?: string }).type === "text" ? String((i as { text?: unknown }).text ?? "") : i && typeof i === "object" && Array.isArray((i as { content?: unknown }).content) ? textoInline((i as { content: unknown }).content) : "")).join("");
};

/** Primeiro parágrafo com texto: ignora imagens, títulos, listas, metadados e parágrafos vazios/só com espaços. */
export function primeiroParagrafo(blocos: BlocoTexto[] | null | undefined): string | null {
  for (const b of blocos ?? []) {
    if (!b || b.type !== "paragraph") continue;
    const t = textoInline(b.content).replace(/\s+/g, " ").trim();
    if (t) return t;
  }
  return null;
}

/** Parágrafo que na prática é um título (curto, sem pontuação final ou todo em negrito). */
const pareceTitulo = (b: BlocoTexto, t: string): boolean => {
  const c = Array.isArray(b.content) ? (b.content as Array<{ type?: string; text?: string; styles?: { bold?: boolean } }>) : [];
  const negrito = c.length > 0 && c.every(i => i?.type !== "text" || !String(i.text ?? "").trim() || i.styles?.bold);
  return negrito || (t.length <= 40 && !/[.!?…:;,"”)]$/.test(t));
};

/** Resumo do Diário: os primeiros parágrafos de texto corrido (pula títulos e títulos disfarçados), até ~max caracteres. */
export function resumoDoDiario(blocos: BlocoTexto[] | null | undefined, max = 420): string | null {
  const partes: string[] = [];
  let total = 0;
  for (const b of blocos ?? []) {
    if (!b || b.type !== "paragraph") continue;
    const t = textoInline(b.content).replace(/\s+/g, " ").trim();
    if (!t || pareceTitulo(b, t)) continue;
    partes.push(t); total += t.length + 1;
    if (partes.length >= 3 || total >= max) break;
  }
  return partes.length ? resumirTexto(partes.join(" "), max) : primeiroParagrafo(blocos);
}

/** Primeiro título da entrada (título de seção ou parágrafo que faz papel de título), se vier antes do texto corrido. */
export function primeiroTituloDoDiario(blocos: BlocoTexto[] | null | undefined): string | null {
  for (const b of blocos ?? []) {
    if (!b || (b.type !== "heading" && b.type !== "paragraph")) continue;
    const t = textoInline(b.content).replace(/\s+/g, " ").trim();
    if (!t) continue;
    return b.type === "heading" || pareceTitulo(b, t) ? resumirTexto(t, 80) : null;
  }
  return null;
}

/** Corta em limite de palavra, com reticências só se cortou. */
export function resumirTexto(t: string, max = 280): string {
  if (t.length <= max) return t;
  const corte = t.slice(0, max).replace(/\s+\S*$/, "");
  return `${corte || t.slice(0, max)}…`;
}

/** Entrada compartilhada mais recente: o Início nunca mostra entradas privadas, nem ao mestre. A RLS é a barreira real. */
export function maisRecenteCompartilhada(entradas: EntradaDiario[]): EntradaDiario | null {
  const ok = entradas.filter(e => e.publicada);
  return ok.reduce<EntradaDiario | null>((a, e) => !a || e.atualizadaEm > a.atualizadaEm ? e : a, null);
}

const TIPOS_TEXTO = new Set(["paragraph", "heading", "quote", "bulletListItem", "numberedListItem", "checkListItem"]);
/** Prévia de cartões e listas: os primeiros blocos com texto (títulos, parágrafos, listas), ignorando imagens, tabelas vazias e blocos em branco. */
export function previaTexto(blocos: BlocoTexto[] | null | undefined, max = 2, separador = " · "): string | null {
  const achados: string[] = [];
  for (const b of blocos ?? []) {
    if (!b || !TIPOS_TEXTO.has(b.type ?? "")) continue;
    const t = textoInline(b.content).replace(/\s+/g, " ").trim();
    if (t) achados.push(t);
    if (achados.length >= max) break;
  }
  return achados.length ? achados.join(separador) : null;
}
