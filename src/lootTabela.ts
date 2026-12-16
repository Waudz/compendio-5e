// Tabela de loot aleatório de uma criatura do Bestiário: cada linha é um item (do catálogo ou avulso) ou uma moeda, com chance em %,
// quantidade fixa ou em dados ("1d12", "2d4+1") e CD opcional de colheita (material de monstro). Sugestão do mestre: o sorteio é do app,
// sem dados físicos, e o resultado vira o Tesouro comum da criatura (editável). Funções puras, sem dependência de tela.
import type { Encontro, ParticipanteEncontro } from "./combate";
import { OBTENCAO_PADRAO, itemLootValido, testeValido, type ItemLoot, type Moeda } from "./loot";

export type LinhaDaTabela = { id: string; nome: string; itemId?: string; moeda?: Moeda; /** 1 a 100. */ chance: number; /** "3" ou "1d12" ou "2d4+1". */ quantidade: string; /** CD do teste para colher (1 a 40); vazio = sem teste. */ cd?: number; /** Perícia do teste (ex.: Medicina). */ teste?: string };
/** Perícias oferecidas para colher o material (a escolhida fica gravada pelo nome). */
export const TESTES_DE_COLHEITA = ["Sobrevivência", "Medicina", "Natureza", "Arcanismo", "Investigação", "Percepção", "Religião", "História", "Prestidigitação", "Atletismo", "Acrobacia"];
export type TabelasDeLoot = Record<string, LinhaDaTabela[]>;

const QTD = /^(\d{1,3})(?:d(\d{1,3})(?:([+-])(\d{1,3}))?)?$/;
const MOEDAS = ["cp", "sp", "ep", "gp", "pp"];
export const quantidadeValida = (s: string) => { const m = QTD.exec(s.trim().toLowerCase()); return !!m && Number(m[1]) >= 1 && (m[2] === undefined || Number(m[2]) >= 2); };

/** Rola "XdY+Z" (ou número fixo). Resultado mínimo 0; texto inválido vale 0. */
export function rolarQuantidade(texto: string, aleatorio: () => number = Math.random): number {
  const m = QTD.exec(texto.trim().toLowerCase());
  if (!m) return 0;
  if (m[2] === undefined) return Number(m[1]);
  let total = 0;
  for (let i = 0; i < Number(m[1]); i++) total += 1 + Math.floor(aleatorio() * Number(m[2]));
  if (m[3]) total += (m[3] === "-" ? -1 : 1) * Number(m[4]);
  return Math.max(0, total);
}

/** Sorteia a tabela: cada linha entra com a sua chance; devolve itens de tesouro prontos (ids novos). */
export function sortearTabela(linhas: readonly LinhaDaTabela[] | undefined, novoId: () => string, aleatorio: () => number = Math.random): ItemLoot[] {
  const saida: ItemLoot[] = [];
  for (const l of linhas ?? []) {
    if (aleatorio() * 100 >= l.chance) continue;
    const quantidade = rolarQuantidade(l.quantidade, aleatorio);
    if (quantidade < 1) continue;
    const item = itemLootValido({ id: novoId(), nome: l.nome, quantidade, ...(l.moeda ? { moeda: l.moeda } : {}), ...(l.itemId ? { itemId: l.itemId } : {}), ...(!l.moeda && l.cd ? { cd: l.cd, ...(l.teste ? { teste: l.teste } : {}) } : {}) });
    if (item) saida.push(item);
  }
  return saida;
}

const txt = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
/** Leitura defensiva (JSON do servidor ou do navegador): descarta o que for inválido. */
export function lerTabelas(v: unknown): TabelasDeLoot {
  const bruto = v && typeof v === "object" ? (v as { tabelas?: unknown }).tabelas ?? v : {};
  const saida: TabelasDeLoot = {};
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return saida;
  for (const [monstro, lista] of Object.entries(bruto as Record<string, unknown>)) {
    if (!/^[a-z0-9-]{1,80}$/.test(monstro) || !Array.isArray(lista)) continue;
    const linhas = lista.slice(0, 40).flatMap((x): LinhaDaTabela[] => {
      if (!x || typeof x !== "object") return [];
      const o = x as Record<string, unknown>, nome = txt(o.nome, 80), chance = o.chance, quantidade = txt(o.quantidade, 12).toLowerCase();
      const moeda = typeof o.moeda === "string" && MOEDAS.includes(o.moeda) ? (o.moeda as Moeda) : undefined;
      if (!nome || typeof chance !== "number" || !(chance >= 1 && chance <= 100) || !quantidadeValida(quantidade)) return [];
      const cd = typeof o.cd === "number" && Number.isSafeInteger(o.cd) && o.cd >= 1 && o.cd <= 40 && !moeda ? o.cd : undefined;
      return [{ id: txt(o.id, 40) || nome, nome, chance: Math.round(chance), quantidade, ...(moeda ? { moeda } : {}), ...(typeof o.itemId === "string" && o.itemId && !moeda ? { itemId: o.itemId.slice(0, 80) } : {}), ...(cd ? { cd } : {}), ...(cd && testeValido(o.teste) ? { teste: o.teste.trim() } : {}) }];
    });
    if (linhas.length || lista.length === 0) saida[monstro] = linhas;
  }
  return saida;
}

const L = (id: string, nome: string, chance: number, quantidade: string, extra: Partial<LinhaDaTabela> = {}): LinhaDaTabela => ({ id, nome, chance, quantidade, ...extra });
/** Exemplos que já vêm no app; a tabela da campanha, quando existe, vale no lugar. */
export const TABELAS_PADRAO: TabelasDeLoot = {
  goblin: [L("arco", "Arco curto", 100, "1", { itemId: "shortbow" }), L("flechas", "Flecha", 100, "1d12", { itemId: "arrow" }), L("cimitarra", "Cimitarra", 100, "1", { itemId: "scimitar" }),
    L("dente", "Dente de ouro", 1, "1"), L("pl", "Peças de platina", 100, "1d6", { moeda: "pp" })],
  "giant-spider": [L("glandula", "Glândula de veneno de aranha gigante", 100, "1", { cd: 12, teste: "Medicina" }), L("presa", "Presa de aranha gigante", 100, "2", { cd: 12, teste: "Sobrevivência" }),
    L("quitina", "Quitina de aranha gigante", 100, "1d4", { cd: 12, teste: "Sobrevivência" }), L("seda", "Seda de aranha gigante", 100, "1d6", { cd: 12, teste: "Sobrevivência" })],
};
export const tabelaDaCriatura = (monstroId: string | undefined, da: TabelasDeLoot) => (monstroId ? da[monstroId] ?? TABELAS_PADRAO[monstroId] : undefined);

/** Dá o loot sorteado a cada criatura que não existia em `antes`. Quem tem CD de colheita ganha o teste padrão de obtenção, se ainda não tinha. */
export function sortearNosNovos(depois: Encontro, antes: Encontro, linhas: readonly LinhaDaTabela[] | undefined, novoId: () => string, aleatorio?: () => number): Encontro {
  if (!linhas?.length) return depois;
  const jaExistiam = new Set(antes.participantes.map(p => p.id));
  return { ...depois, participantes: depois.participantes.map(p => (jaExistiam.has(p.id) ? p : comTesouroSorteado(p, linhas, novoId, aleatorio))) };
}
/** Troca o tesouro da criatura por um novo sorteio da tabela. */
export function comTesouroSorteado(p: ParticipanteEncontro, linhas: readonly LinhaDaTabela[], novoId: () => string, aleatorio?: () => number): ParticipanteEncontro {
  const loot = sortearTabela(linhas, novoId, aleatorio), { loot: _l, ...resto } = p; void _l;
  const precisaTeste = loot.some(i => i.cd !== undefined);
  return { ...resto, ...(loot.length ? { loot } : {}), ...(precisaTeste && !p.obtencao ? { obtencao: OBTENCAO_PADRAO } : {}) };
}
