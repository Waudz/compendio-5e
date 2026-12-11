import { ehMulticlasse, nivelNaClasse } from "../criador/classes-do-personagem";
import { pesoDoExemplar } from "../itens/exemplar";
// Estado de jogo da ficha (D&D 5e 2014), em funções puras. Tudo é guardado no próprio `draft` (campos opcionais, sem migração) e não altera a
// CONSTRUÇÃO do personagem: modificadores temporários, condições e usos são do jogo. Regras de dano, cura, morte, descanso, recarga e carga
// seguem o Compêndio 1.0 (`js/jogo.js`, `js/recursos.js`, `js/personagem.js`); os cálculos de atributos continuam no motor `regras-2014`.
import { exigeSintonia, idDasRegras, srdItem } from "../catalogue/srd-2014-items";
import { itemDaCampanha } from "../catalogue/campanha";
import type { CharacterDraft, CharacterSheet } from "../rules/character-domain";
import type { ChaveMoeda } from "../moedas/moedas";


export type AlvoMod = "ac" | "initiative" | "speed" | "passivePerception" | "saves" | "attacks";
export const ROTULO_ALVO: Record<AlvoMod, string> = { ac: "CA", initiative: "Iniciativa", speed: "Deslocamento (m)", passivePerception: "Percepção passiva", saves: "Testes de resistência", attacks: "Ataques" };
export type TipoDefesa = "resistencia" | "imunidade" | "vulnerabilidade" | "vantagem";
export const ROTULO_DEFESA: Record<TipoDefesa, string> = { resistencia: "Resistência", imunidade: "Imunidade", vulnerabilidade: "Vulnerabilidade", vantagem: "Vantagem" };
export type ModTemporario = { id: string; nome: string; alvo: AlvoMod; valor: number };
export type Defesa = { id: string; tipo: TipoDefesa; texto: string };
export type AtaquePersonalizado = { id: string; nome: string; bonus: string; dano: string; notas?: string };
export type Movimento = { em: string; texto: string; /** Nas operações do servidor, `{item}` no texto é este item do catálogo. */ itemId?: string };
export type TipoConcedido = "talento" | "magia" | "habilidade";
export const ATRIBUTOS_CONJ = ["str", "dex", "con", "int", "wis", "cha"] as const;
/** Talento, magia ou habilidade entregue pelo mestre ou ligada a um item do inventário (`itemInstancia`). */
export type Concedido = {
  id: string; tipo: TipoConcedido; nome: string; origem: string; descricao?: string;
  /** Magia do catálogo (quando `tipo` é magia). */ ref?: string;
  atributo?: (typeof ATRIBUTOS_CONJ)[number]; cd?: number; ataque?: number; salvaguarda?: string; efeito?: string;
  /** Só vale enquanto esta instância de item estiver no inventário (e equipada, se puder ser). */ itemInstancia?: string;
};
export const MAX_CONCEDIDOS = 40;
/** Recurso criado pelo mestre (Dados de Superioridade, pontos de uma subclasse fora do SRD, carga de um item...), com usos e recarga próprios. */
export type RecursoPersonalizado = { id: string; nome: string; maximo: number; usados: number; recarga: "curto" | "longo" | "nenhuma" };
export const MAX_RECURSOS = 20;
export type EstadoJogo = {
  condicoes: string[]; inspiracao: boolean; morte: { sucessos: number; falhas: number };
  modificadores: ModTemporario[]; defesas: Defesa[]; ataques: AtaquePersonalizado[]; historico: Movimento[]; concedidos: Concedido[];
  /** Ataques, magias e características marcados como favoritos (`ataque:…`, `magia:…`, `carac:…`). */ favoritos: string[];
  /** Fúria ativa (Bárbaro): dá resistências e bônus de dano até ser encerrada ou o descanso. */ furia: boolean;
  /** Arma Sagrada (Juramento de Devoção) ativa. */ armaSagrada: boolean; armaSagradaItem?: string;
  recursos: RecursoPersonalizado[];
  /** Níveis de exaustão (0 a 6, regras 2014). */ exaustao: number;
  /** Presságio (Escola de Adivinhação): os d20 rolados no descanso longo e ainda não usados. */ presagio: number[];
  /** Proteção Arcana (Abjuração) já criada desde o último descanso longo. */ protecao: boolean;
  /** Colheita Sinistra já usada neste turno (limpa em "Novo turno" e nos descansos). */ colheita: boolean;
  /** Sobrecarga (Evocação): vezes em que foi usada desde o último descanso longo. */ sobrecarga: number;
  /** Magia mantida com concentração (só uma por vez); vazio se nenhuma. */ concentracao: string;
  /** Selo "Novo" do inventário: exemplares adicionados pela própria ficha e ainda não consultados; */ novos: string[];
  /** e os recebimentos do histórico (`em|item`) já vistos. Consultar o item tira o selo para o jogador e para o mestre. */ vistos: string[];
};
export const MAX_FAVORITOS = 60;
export const MAX_HISTORICO = 40;

const obj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const texto = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const inteiro = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.trunc(v))) : min);
const lista = <T,>(v: unknown, max: number, ler: (x: Record<string, unknown>) => T | null): T[] => (Array.isArray(v) ? v.slice(0, max).flatMap(x => { const r = obj(x) ? ler(x) : null; return r ? [r] : []; }) : []);

/** Leitura segura (o dado pode vir de outra versão ou de outro aparelho): o que não serve é ignorado, nunca quebra a ficha. */
export function lerEstadoJogo(draft: { play?: unknown }): EstadoJogo {
  const p = obj(draft.play) ? draft.play : {};
  const morte = obj(p.morte) ? p.morte : {};
  return {
    condicoes: Array.isArray(p.condicoes) ? [...new Set(p.condicoes.filter((c): c is string => typeof c === "string" && !!c))].slice(0, 30) : [],
    inspiracao: p.inspiracao === true,
    morte: { sucessos: inteiro(morte.sucessos, 0, 3), falhas: inteiro(morte.falhas, 0, 3) },
    modificadores: lista(p.modificadores, 20, x => (texto(x.id, 60) && typeof x.alvo === "string" && x.alvo in ROTULO_ALVO && typeof x.valor === "number" ? { id: texto(x.id, 60), nome: texto(x.nome, 60), alvo: x.alvo as AlvoMod, valor: inteiro(x.valor, -30, 30) } : null)),
    defesas: lista(p.defesas, 30, x => (texto(x.id, 60) && typeof x.tipo === "string" && x.tipo in ROTULO_DEFESA && texto(x.texto, 80).trim() ? { id: texto(x.id, 60), tipo: x.tipo as TipoDefesa, texto: texto(x.texto, 80) } : null)),
    ataques: lista(p.ataques, 20, x => (texto(x.id, 60) && texto(x.nome, 60).trim() ? { id: texto(x.id, 60), nome: texto(x.nome, 60), bonus: texto(x.bonus, 20), dano: texto(x.dano, 60), ...(texto(x.notas, 200) ? { notas: texto(x.notas, 200) } : {}) } : null)),
    historico: lista(p.historico, MAX_HISTORICO, x => (texto(x.texto, 160) ? { em: texto(x.em, 30), texto: texto(x.texto, 160), ...(texto(x.itemId, 80) ? { itemId: texto(x.itemId, 80) } : {}) } : null)),
    concedidos: lista(p.concedidos, MAX_CONCEDIDOS, lerConcedido),
    recursos: lista(p.recursos, MAX_RECURSOS, x => { const maximo = inteiro(x.maximo, 0, 99); return texto(x.id, 60) && texto(x.nome, 60).trim() && maximo > 0 ? { id: texto(x.id, 60), nome: texto(x.nome, 60), maximo, usados: Math.min(maximo, inteiro(x.usados, 0, 99)), recarga: x.recarga === "curto" || x.recarga === "nenhuma" ? x.recarga : "longo" } : null; }),
    exaustao: inteiro(p.exaustao, 0, 6),
    presagio: Array.isArray(p.presagio) ? p.presagio.filter((x): x is number => typeof x === "number" && x >= 1 && x <= 20).map(Math.trunc).slice(0, 3) : [],
    sobrecarga: inteiro(p.sobrecarga, 0, 99), protecao: p.protecao === true, colheita: p.colheita === true,
    novos: textos(p.novos, 200), vistos: textos(p.vistos, 100),
    furia: p.furia === true, armaSagrada: p.armaSagrada === true, ...(p.armaSagrada === true && texto(p.armaSagradaItem, 120) ? { armaSagradaItem: texto(p.armaSagradaItem, 120) } : {}), concentracao: texto(p.concentracao, 80),
    favoritos: Array.isArray(p.favoritos) ? [...new Set(p.favoritos.filter((x): x is string => typeof x === "string" && !!x && x.length <= 120))].slice(0, MAX_FAVORITOS) : [],
  };
}
function textos(v: unknown, max: number): string[] { return Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && !!x && x.length <= 120))].slice(-max) : []; }
function lerConcedido(x: Record<string, unknown>): Concedido | null {
  const tipo = x.tipo === "talento" || x.tipo === "magia" || x.tipo === "habilidade" ? x.tipo : null;
  if (!tipo || !texto(x.id, 60) || !texto(x.nome, 80).trim()) return null;
  const opcional = (chave: "descricao" | "ref" | "salvaguarda" | "efeito" | "itemInstancia", max: number) => (texto(x[chave], max) ? { [chave]: texto(x[chave], max) } : {});
  const numeroOpcional = (chave: "cd" | "ataque", min: number, max: number) => (typeof x[chave] === "number" ? { [chave]: inteiro(x[chave], min, max) } : {});
  return { id: texto(x.id, 60), tipo, nome: texto(x.nome, 80), origem: texto(x.origem, 80) || "Mestre", ...opcional("descricao", 2000), ...opcional("ref", 80), ...opcional("salvaguarda", 40), ...opcional("efeito", 200), ...opcional("itemInstancia", 80),
    ...(ATRIBUTOS_CONJ.includes(x.atributo as never) ? { atributo: x.atributo as Concedido["atributo"] } : {}), ...numeroOpcional("cd", 1, 40), ...numeroOpcional("ataque", -10, 30) };
}
/** Os concedidos que valem agora: os de item só com o item no inventário e, se for equipável, equipado. Um benefício preso a um item
 *  também espera a identificação e, quando o item exige, a sintonização. */
export function concedidosAtivos(draft: { inventory: { id: string; itemId: string; equipped: boolean; attuned?: boolean; sintonia?: boolean; baseItemId?: string }[] }, estado: EstadoJogo): Concedido[] {
  return estado.concedidos.filter(c => !c.itemInstancia || draft.inventory.some(i => i.id === c.itemInstancia
    && !itemDaCampanha(i.itemId)?.mascara && !i.itemId.startsWith("unid-")
    && (!exigeSintonia(i) || !!i.attuned)
    && (i.equipped || !podeEquipar(idDasRegras(i)))));
}
export const comEstado = (draft: CharacterDraft, patch: Partial<EstadoJogo>): CharacterDraft => ({ ...draft, play: { ...lerEstadoJogo(draft), ...patch } });
export const somaTemporaria = (estado: EstadoJogo, alvo: AlvoMod) => estado.modificadores.filter(m => m.alvo === alvo).reduce((s, m) => s + m.valor, 0);
export const registrarMovimento = (draft: CharacterDraft, textoMov: string, agora = new Date(), itemId?: string): CharacterDraft => {
  const e = lerEstadoJogo(draft), historico = [{ em: agora.toISOString(), texto: textoMov.slice(0, 160), ...(itemId ? { itemId } : {}) }, ...e.historico];
  // um recebimento ainda não visto que sai do histórico passa para a lista de novos: o selo não some por idade
  const saem = historico.slice(MAX_HISTORICO).filter(m => m.itemId && /^(Recebeu|Comprou) /.test(m.texto) && !e.vistos.includes(`${m.em}|${m.itemId}`))
    .flatMap(m => [...(draft.inventory ?? [])].reverse().find(i => i.itemId === m.itemId && i.origin !== "starting")?.id ?? []);
  return comEstado(draft, { historico: historico.slice(0, MAX_HISTORICO), ...(saem.length ? { novos: [...e.novos, ...saem] } : {}) });
};

// ---------------------------------------------------------------- pontos de vida
/** Dano: consome primeiro os PV temporários. */
export function causarDano(draft: CharacterDraft, n: number): CharacterDraft {
  if (!Number.isSafeInteger(n) || n <= 0) return draft;
  const doTemp = Math.min(draft.temporaryHp, n);
  return { ...draft, temporaryHp: draft.temporaryHp - doTemp, currentHp: Math.max(0, draft.currentHp - (n - doTemp)) };
}
/** Cura: até o máximo. Voltar de 0 PV zera as salvaguardas contra a morte. */
export function curar(draft: CharacterDraft, maximo: number, n: number): CharacterDraft {
  if (!Number.isSafeInteger(n) || n <= 0) return draft;
  const prox = { ...draft, currentHp: Math.min(maximo, draft.currentHp + n) };
  return draft.currentHp === 0 && prox.currentHp > 0 ? comEstado(prox, { morte: { sucessos: 0, falhas: 0 } }) : prox;
}
/** PV temporários não se acumulam: o valor informado substitui o atual (0 remove). */
export const definirTemporarios = (draft: CharacterDraft, n: number): CharacterDraft => (Number.isSafeInteger(n) && n >= 0 && n <= 999 ? { ...draft, temporaryHp: n } : draft);

// ---------------------------------------------------------------- exaustão (2014)
/** Efeitos acumulados do nível de exaustão: cada nível inclui os anteriores. */
export const EFEITOS_DE_EXAUSTAO = ["", "Desvantagem em testes de atributo", "Deslocamento reduzido à metade", "Desvantagem em ataques e salvaguardas", "PV máximos reduzidos à metade", "Deslocamento reduzido a 0", "Morte"] as const;
export const efeitosDaExaustao = (nivel: number) => EFEITOS_DE_EXAUSTAO.slice(1, Math.min(6, Math.max(0, nivel)) + 1);
export const definirExaustao = (draft: CharacterDraft, nivel: number): CharacterDraft => (Number.isInteger(nivel) && nivel >= 0 && nivel <= 6 ? registrarMovimento(comEstado(draft, { exaustao: nivel }), nivel === 0 ? "Exaustão removida" : `Exaustão: nível ${nivel}`) : draft);
/** Deslocamento efetivo com a exaustão: metade no nível 2, zero a partir do 5. */
/** PV máximo com a exaustão: a partir do nível 4, metade (arredondada para baixo, mínimo 1). O valor original continua na ficha e volta quando o nível baixa. */
export const pvMaximoComExaustao = (maximo: number, nivel: number) => (nivel >= 4 ? Math.max(1, Math.floor(maximo / 2)) : maximo);
/** `base` em metros (1 pé = 0,3 m). A metade é calculada em pés, arredondada para baixo como nas regras (9 m, ou 30 pés, passam a 4,5 m). */
export const deslocamentoComExaustao = (base: number, nivel: number) => (nivel >= 5 ? 0 : nivel >= 2 ? Math.round(Math.floor(base / 0.6 + 1e-9) * 3) / 10 : base);

// ---------------------------------------------------------------- recursos e descansos
export type Recarga = "curto" | "longo";
const CURTOS = new Set(["second-wind", "actionSurges", "kiPoints", "channelDivinityCharges", "channel-divinity", "wild-shape", "stroke-of-luck", "breath-weapon", "superiority-dice", "fey-presence", "misty-escape", "dark-delirium", "entropic-ward", "illusory-self", "third-eye", "shapechanger"]);
/** Quando o recurso volta. Espaços do Bruxo (Pacto) voltam no descanso curto; Inspiração de Bardo também, a partir do nível 5. */
export function recargaDe(id: string, classe: string, nivel: number): Recarga {
  if (id.startsWith("spell-slot-")) return classe === "warlock" || id.startsWith("spell-slot-pacto-") ? "curto" : "longo";
  if (id === "bardic-inspiration") return nivel >= 5 ? "curto" : "longo";
  return CURTOS.has(id) ? "curto" : "longo";
}
const semGasto = (gasto: Record<string, number>, ids: string[]) => Object.fromEntries(Object.entries(gasto).filter(([id]) => !ids.includes(id)));
/** Recarga de um recurso considerando todas as classes do personagem. */
export const recargaDoPersonagem = (id: string, draft: CharacterDraft): Recarga =>
  recargaDe(id, ehMulticlasse(draft) ? "" : draft.classId, id === "bardic-inspiration" ? nivelNaClasse(draft, "bard") : draft.level);
/** Cargas gastas de um exemplar. Só voltam sozinhas no descanso quando o item recupera tudo nele. */
const PREFIXO_DE_CARGAS = "carga:";
export const chaveDeCargas = (instancia: string) => PREFIXO_DE_CARGAS + instancia;
export function definirCargasGastas(draft: CharacterDraft, instancia: string, gasto: number): CharacterDraft {
  const resto = semGasto(draft.spentResources, [chaveDeCargas(instancia)]);
  return { ...draft, spentResources: gasto > 0 ? { ...resto, [chaveDeCargas(instancia)]: gasto } : resto };
}
const itemDasCargas = (draft: CharacterDraft, chave: string) => srdItem(draft.inventory.find(i => chaveDeCargas(i.id) === chave)?.itemId ?? "");
const voltaNoDescanso = (draft: CharacterDraft, chave: string, longo: boolean) => {
  const c = itemDasCargas(draft, chave)?.cargas;
  return !!c && !c.recupera && (c.recarga === "curto" || (longo && c.recarga === "longo"));
};
export function descansoCurto(draft: CharacterDraft): CharacterDraft {
  const voltam = Object.keys(draft.spentResources).filter(id => id.startsWith(PREFIXO_DE_CARGAS) ? voltaNoDescanso(draft, id, false) : id !== "hit-dice" && recargaDoPersonagem(id, draft) === "curto");
  return registrarMovimento(comEstado({ ...draft, spentResources: semGasto(draft.spentResources, voltam) }, { furia: false, armaSagrada: false, colheita: false, recursos: lerEstadoJogo(draft).recursos.map(r => (r.recarga === "curto" ? { ...r, usados: 0 } : r)) }), "Descanso curto");
}
/** O que um descanso devolveu: compara os usos gastos antes e depois. `rotulo` dá o nome legível do recurso. */
export function resumoDeDescanso(antes: CharacterDraft, depois: CharacterDraft, rotulo: (id: string) => string): string[] {
  const itens: string[] = [];
  for (const [id, gasto] of Object.entries(antes.spentResources)) {
    const volta = gasto - (depois.spentResources[id] ?? 0);
    if (volta > 0) itens.push(`${id.startsWith(PREFIXO_DE_CARGAS) ? `Cargas de ${itemDasCargas(antes, id)?.nome ?? "item"}` : rotulo(id)}: ${volta}`);
  }
  const e0 = lerEstadoJogo(antes), e1 = lerEstadoJogo(depois);
  for (const r of e0.recursos) { const v = r.usados - (e1.recursos.find(x => x.id === r.id)?.usados ?? r.usados); if (v > 0) itens.push(`${r.nome}: ${v}`); }
  if (e0.exaustao > e1.exaustao) itens.push(`Exaustão: nível ${e0.exaustao} para ${e1.exaustao}`);
  if (e0.furia && !e1.furia) itens.push("Fúria encerrada");
  if (e0.concentracao && !e1.concentracao) itens.push(`Concentração encerrada: ${e0.concentracao}`);
  return itens;
}
/** 2014: o descanso longo só beneficia quem começa com pelo menos 1 PV. Recupera PV, recursos, metade dos dados de vida (mínimo 1) e zera a morte. */
export function descansoLongo(draft: CharacterDraft, maximo: number): { ok: true; draft: CharacterDraft } | { ok: false; motivo: string } {
  if (draft.currentHp < 1) return { ok: false, motivo: "É preciso ter pelo menos 1 PV no começo do descanso longo para receber os benefícios." };
  const usados = draft.spentResources["hit-dice"] ?? 0, restam = Math.max(0, usados - Math.max(1, Math.floor(draft.level / 2)));
  const gasto: Record<string, number> = { ...(restam ? { "hit-dice": restam } : {}),
    ...Object.fromEntries(Object.entries(draft.spentResources).filter(([id]) => id.startsWith(PREFIXO_DE_CARGAS) && !voltaNoDescanso(draft, id, true))) };
  return { ok: true, draft: registrarMovimento(comEstado({ ...draft, currentHp: maximo, temporaryHp: 0, spentResources: gasto }, { morte: { sucessos: 0, falhas: 0 }, furia: false, armaSagrada: false, concentracao: "", presagio: [], sobrecarga: 0, protecao: false, colheita: false, exaustao: Math.max(0, lerEstadoJogo(draft).exaustao - 1), recursos: lerEstadoJogo(draft).recursos.map(r => (r.recarga === "nenhuma" ? r : { ...r, usados: 0 })) }), "Descanso longo") };
}
/** Usa (+1) ou devolve (-1) um uso, dentro dos limites calculados pela ficha. */
export function usarRecurso(draft: CharacterDraft, sheet: CharacterSheet, id: string, delta: 1 | -1): CharacterDraft {
  const r = sheet.resources[id]; if (!r) return draft;
  const gasto = (draft.spentResources[id] ?? 0) + delta;
  if (gasto < 0 || (r.maximum !== null && gasto > r.maximum)) return draft;
  return { ...draft, spentResources: { ...draft.spentResources, [id]: gasto } };
}

// ---------------------------------------------------------------- defesas e sentidos (derivados da construção + o que o jogador/mestre anotar)
const ANCESTRAL: Record<string, string> = { black: "ácido", blue: "elétrico", brass: "fogo", bronze: "elétrico", copper: "ácido", gold: "fogo", green: "veneno", red: "fogo", silver: "frio", white: "frio" };
export function defesasDerivadas(draft: CharacterDraft, tracos: readonly { index: string }[], ancestral?: string): Defesa[] {
  const tem = (i: string) => tracos.some(t => t.index === i);
  const r: Defesa[] = [];
  const add = (tipo: TipoDefesa, t: string) => r.push({ id: `auto:${tipo}:${t}`, tipo, texto: t });
  if (tem("dwarven-resilience") || tem("stout-resilience")) add("resistencia", "veneno");
  if (tem("hellish-resistance")) add("resistencia", "fogo");
  if (draft.raceId === "dragonborn" && ancestral && ANCESTRAL[ancestral]) add("resistencia", ANCESTRAL[ancestral]);
  if (tem("fey-ancestry")) add("imunidade", "sono mágico");
  if (nivelNaClasse(draft, "monk") >= 10) { add("imunidade", "veneno"); add("imunidade", "doenças"); }
  if (nivelNaClasse(draft, "paladin") >= 3) add("imunidade", "doenças");
  const opcoes = draft.decisions.flatMap(c => c.optionIds);
  if (nivelNaClasse(draft, "wizard") >= 10 && opcoes.some(o => o.endsWith("necromancy"))) add("resistencia", "necrótico (Habituado à Morte)");
  if (nivelNaClasse(draft, "wizard") >= 14 && opcoes.some(o => o.endsWith("abjuration"))) { add("resistencia", "dano de magias (Resistência a Magia)"); add("vantagem", "salvaguardas contra magias (Resistência a Magia)"); }
  for (const o of opcoes) { const m = /transmuters-stone-(acid|cold|fire|lightning|thunder)$/.exec(o); if (m && nivelNaClasse(draft, "wizard") >= 6) add("resistencia", ({ acid: "ácido", cold: "frio", fire: "fogo", lightning: "elétrico", thunder: "trovejante" })[m[1]] + " (Pedra do Transmutador)"); }
  if (lerEstadoJogo(draft).furia) for (const t of ["contundente", "cortante", "perfurante"]) add("resistencia", `${t} (Fúria)`);
  return r;
}
export const sentidosEspeciais = (tracos: readonly { index: string }[]) => (tracos.some(t => t.index === "darkvision") ? ["Visão no escuro 18 m"] : []);

// ---------------------------------------------------------------- inventário
export function pesoCarregado(draft: CharacterDraft): number {
  return Math.round(draft.inventory.reduce((s, i) => s + (pesoDoExemplar(i) ?? 0) * i.quantity, 0) * 100) / 100;
}
/** Como no Compêndio 1.0: Força × 7 kg. */
export const capacidadeDeCarga = (forca: number) => forca * 7;
export type CategoriaInv = "armas" | "protecao" | "consumiveis" | "outros" | "missao";
export function categoriaDoItem(itemId: string): CategoriaInv {
  const d = srdItem(itemId);
  return d?.categoria === "missao" ? "missao" : d?.arma ? "armas" : d?.armadura ? "protecao" : d?.categoria === "pocao" || d?.categoria === "alimento" || d?.categoria === "municao" || d?.categoria === "pergaminho" ? "consumiveis" : "outros";
}
/** Só armas, armaduras, escudos e acessórios vestíveis podem ser equipados. */
export function podeEquipar(itemId: string): boolean {
  const d = srdItem(itemId);
  return !!(d && (d.arma || d.armadura || d.espaco || d.modificadores?.length));
}

export function definirMoeda(draft: CharacterDraft, chave: ChaveMoeda, n: number): CharacterDraft {
  if (!Number.isSafeInteger(n) || n < 0 || n > 10_000_000) return draft;
  return { ...draft, currency: { cp: 0, sp: 0, gp: 0, ...draft.currency, [chave]: n } };
}
