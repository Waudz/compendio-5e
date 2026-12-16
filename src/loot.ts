// Loot e recipientes dos encontros (funções puras, sem dependências de tela).
// Reutiliza o vocabulário já existente: `itemId` é o id canônico do catálogo de itens (mesmo de InventoryEntry.itemId), `nome` cobre o item
// personalizado (InventoryEntry.customName) e as moedas seguem `CharacterDraft.currency` (cp/sp/gp). Não há inventário paralelo:
// aqui só se registra o que o encontro oferece e o andamento; a entrega automática a fichas/inventários é uma etapa futura.
//
// Configuração original: ItemLoot em `participante.loot` (POR CRIATURA individual), `encontro.recompensas` e `encontro.recipientes[].itens`.
// Estado atual: `atual.loot` (LinhaLoot), uma linha por item e por origem, com quantidades encontrada/coletada/distribuída.

export type Moeda = "cp" | "sp" | "ep" | "gp" | "pp";
export const ROTULO_MOEDA: Record<Moeda, string> = { cp: "peças de cobre", sp: "peças de prata", ep: "peças de electro", gp: "peças de ouro", pp: "peças de platina" };
const MOEDAS: readonly string[] = ["cp", "sp", "ep", "gp", "pp"];
/** A denominação original é preservada; a campanha decide quais moedas podem ser movimentadas. */
const MOEDAS_DA_LINHA = MOEDAS;
const paraLinha = (i: ItemLoot): Pick<ItemLoot, "moeda" | "quantidade"> => ({moeda:i.moeda,quantidade:i.quantidade});

/** Item (ou moeda) configurado no encontro. `id` é estável dentro do encontro. */
export type ItemLoot = { id: string; cd?: number; /** Perícia do teste de colheita (junto da CD). */ teste?: string; /** Aparência escolhida do exemplar. */ imageId?: string; itemId?: string; /** Base mundana de item genérico, definida na preparação (ou depois, na entrega). */ baseItemId?: string; moeda?: Moeda; nome: string; quantidade: number; descricao?: string; /** Nome próprio dado a este exemplar. */ apelido?: string; /** Descoberta física: exemplar único, sempre 1. */ descobertaId?: string };
/** Recipiente identificável (baú, armário, saco) com inventário próprio. `id` estável: futura ligação com salas/Anotações. */
export const TIPOS_DE_RECIPIENTE = ["bau", "armario", "cofre", "saco", "barril", "caixa", "cadaver", "outro"] as const;
export type TipoDeRecipiente = (typeof TIPOS_DE_RECIPIENTE)[number];
export const ROTULO_RECIPIENTE: Record<TipoDeRecipiente, string> = { bau: "Baú", armario: "Armário", cofre: "Cofre", saco: "Saco", barril: "Barril", caixa: "Caixa", cadaver: "Cadáver", outro: "Outro" };
/** As CDs são só referência do mestre durante a exploração: nada é rolado nem bloqueado. */
export type Recipiente = { id: string; nome: string; descricao?: string; itens: ItemLoot[]; tipo?: TipoDeRecipiente; cdDescobrir?: number; cdAbrir?: number; /** Imagem própria (mesmo sistema do retrato: `storage:` ou endereço, com enquadramento). Sem ela, o ícone do tipo. */ imagem?: string; /** Notas privadas do mestre. */ notas?: string };
export const testeValido = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0 && v.trim().length <= 40;
/** "Sobrevivência, CD 12" (ou só "CD 12" quando a perícia não foi escolhida). */
export const textoDoTeste = (l: { cd?: number; teste?: string }) => (l.cd === undefined ? "" : l.teste ? `${l.teste}, CD ${l.cd}` : `CD ${l.cd}`);
export const cdValida = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 1 && v <= 40;
/** "3 itens · 50 PO", ou vazio quando não há nada. */
export function resumoDoTesouro(itens: readonly ItemLoot[]): string {
  const n = itens.filter(i => !i.moeda).length;
  const moedas = ([["pp", "PL"], ["gp", "PO"], ["ep", "PE"], ["sp", "PP"], ["cp", "PC"]] as const).map(([m, s]) => { const t = itens.filter(i => i.moeda === m).reduce((a, i) => a + i.quantidade, 0); return t ? `${t} ${s}` : ""; });
  return [n ? `${n} ${n === 1 ? "item" : "itens"}` : "", ...moedas].filter(Boolean).join(" · ");
}

export type OrigemLoot = { tipo: "criatura"; criaturaId: string } | { tipo: "recipiente"; recipienteId: string } | { tipo: "recompensa"; armazenamentoId?: string; nome?: string };
/** Linha do estado atual. Ids estáveis: `id` = origem + id do item configurado. Os dados do item são uma cópia da hora em que a linha foi criada. */
export type LinhaLoot = { id: string; cd?: number; teste?: string; lootId: string; origem: OrigemLoot; itemId?: string; baseItemId?: string; imageId?: string; moeda?: Moeda; nome: string; descricao?: string; apelido?: string; quantidade: number; encontrado?: boolean; coletada: number; distribuida: number; descobertaId?: string; /** Quanto foi mesmo para um inventário: o registro manual não desfaz. */ entregue?: number };
export type EstadoLoot = "disponivel" | "encontrado" | "coletado" | "distribuido";
export const ROTULO_LOOT: Record<EstadoLoot, string> = { disponivel: "Disponível", encontrado: "Encontrado", coletado: "Coletado", distribuido: "Distribuído" };

export type Obtencao = { teste: string; tempo?: string; tentativas: number | null };
export const OBTENCAO_PADRAO: Obtencao = { teste: "Sobrevivência", tentativas: 1 };

export function lerObtencao(v: unknown): Obtencao | undefined {
  if (!obj(v) || typeof v.teste !== "string" || !v.teste.trim()) return undefined;
  const tempo = typeof v.tempo === "string" ? v.tempo.trim().slice(0, 60) : "";
  return { teste: v.teste.trim().slice(0, 60), ...(tempo ? { tempo } : {}),
    tentativas: v.tentativas === null ? null : cdValida(v.tentativas) ? v.tentativas : 1 };
}
export const totalValido = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v);
export const lerResultados = (v: unknown): number[] => Array.isArray(v) ? v.filter(totalValido) : [];

export function estadoObtencao(enc: FonteLoot, l: LinhaLoot) {
  if (l.origem.tipo !== "criatura") return "disponivel";
  const id = l.origem.criaturaId;
  const criatura = enc.atual?.criaturas.find(c => c.id === id);
  if (l.cd === undefined) return "disponivel";
  const resultados = criatura?.resultadosObtencao ?? [];
  return !resultados.length ? "aguardando" : resultados.some(r => r >= l.cd!) ? "disponivel" : "nao_obtido";
}
export function podeDistribuirLoot(enc: FonteLoot, l: LinhaLoot, narrativa = false) {
  if (restante(l) <= 0 || estadoObtencao(enc, l) !== "disponivel") return false;
  if (l.origem.tipo !== "criatura" || narrativa) return true;
  const id = l.origem.criaturaId;
  return enc.atual?.criaturas.some(c => c.id === id && c.situacao === "derrotada") ?? false;
}
export function registrarObtencao<E extends FonteLoot>(enc: E, criaturaId: string, total: number, regra: Obtencao, corrigir = false): E {
  const c = enc.atual?.criaturas.find(x => x.id === criaturaId);
  if (!enc.atual || c?.situacao !== "derrotada" || !totalValido(total)) return enc;
  const anteriores = c.resultadosObtencao ?? [];
  if (corrigir ? !anteriores.length : anteriores.length >= (regra.tentativas ?? Infinity)) return enc;
  const resultadosObtencao = [...(corrigir ? anteriores.slice(0, -1) : anteriores), total];
  return { ...enc, atual: { ...enc.atual, criaturas: enc.atual.criaturas.map(x => x.id === criaturaId ? { ...x, resultadosObtencao } : x) } };
}

/** Parte do encontro que o loot precisa ler (evita importar combate.ts e criar ciclo). */
export type FonteLoot = {
  participantes: { id: string; loot?: ItemLoot[]; individuais?: Record<string, { loot?: ItemLoot[] }> }[]; recompensas?: ItemLoot[]; recipientes?: Recipiente[];
  atual?: { criaturas: { id: string; participanteId: string; situacao: "viva" | "derrotada"; resultadosObtencao?: readonly number[] }[]; loot?: LinhaLoot[] };
};

export const idLinha = (o: OrigemLoot, lootId: string) => `${o.tipo === "criatura" ? `c:${o.criaturaId}` : o.tipo === "recipiente" ? `r:${o.recipienteId}` : o.armazenamentoId ? `s:${o.armazenamentoId}` : "g"}|${lootId}`;
export const restante = (l: LinhaLoot) => l.quantidade - l.distribuida;
/** Derivado das quantidades: nunca guardado, não pode ficar incoerente. */
export function estadoLoot(l: LinhaLoot): EstadoLoot {
  if (l.distribuida >= l.quantidade) return "distribuido";
  if (l.coletada > 0 || l.distribuida > 0) return "coletado";
  return l.encontrado ? "encontrado" : "disponivel";
}
/** O que a tela mostra: o mestre só precisa saber se ainda há o que entregar. */
export const situacaoDaEntrega = (l: LinhaLoot): "Disponível" | "Parcialmente distribuído" | "Distribuído" => (l.distribuida >= l.quantidade ? "Distribuído" : l.distribuida > 0 ? "Parcialmente distribuído" : "Disponível");
/** Registro manual de entrega (sem servidor): a coleta é feita junto, nunca como etapa à parte. */
export function registrarEntrega<E extends FonteLoot>(enc: E, id: string, quantidade: number): E {
  const l = enc.atual?.loot?.find(x => x.id === id);
  if (!l) return enc;
  const falta = quantidade - (l.coletada - l.distribuida);
  return ajustarDistribuicao(falta > 0 ? ajustarColeta(enc, id, falta) : enc, id, quantidade);
}
export const textoLoot = (i: { nome: string; quantidade: number; moeda?: Moeda }) => (i.moeda ? `${i.quantidade} ${i.quantidade === 1 ? ROTULO_MOEDA[i.moeda].replace("peças", "peça") : ROTULO_MOEDA[i.moeda]}` : `${i.quantidade}× ${i.nome}`);

/** Valida um item novo: nome obrigatório (ou moeda), quantidade 1..9999. Devolve undefined se inválido. */
export function itemLootValido(i: { id: string; cd?: number; teste?: string; itemId?: string; baseItemId?: string; imageId?: string; moeda?: Moeda; nome: string; quantidade: number; descricao?: string; apelido?: string; descobertaId?: string }): ItemLoot | undefined {
  const nome = i.nome.trim().slice(0, 80), d = i.descricao?.trim().slice(0, 300);
  if (!i.id || !nome || !Number.isSafeInteger(i.quantidade) || i.quantidade < 1 || i.quantidade > 9999) return undefined;
  if (i.moeda !== undefined && !MOEDAS.includes(i.moeda)) return undefined;
  if (i.descobertaId && (i.quantidade !== 1 || i.moeda)) return undefined;
  if (i.cd !== undefined && (i.moeda || !cdValida(i.cd))) return undefined;
  return { id: i.id, ...(i.cd !== undefined ? { cd: i.cd } : {}), ...(i.cd !== undefined && !i.moeda && testeValido(i.teste) ? { teste: i.teste!.trim() } : {}), ...(i.itemId ? { itemId: i.itemId } : {}), ...(i.itemId && i.baseItemId ? { baseItemId: i.baseItemId } : {}), ...(i.itemId && i.imageId ? { imageId: i.imageId } : {}), ...(i.moeda ? { moeda: i.moeda } : {}), nome, quantidade: i.quantidade, ...(d ? { descricao: d } : {}), ...(i.itemId && i.apelido?.trim() ? { apelido: i.apelido.trim().slice(0, 120) } : {}), ...(i.descobertaId ? { descobertaId: i.descobertaId } : {}) };
}

// ---------------------------------------------------------------- leitura segura (dado salvo nunca é confiável)
const obj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
export function lerItensLoot(v: unknown): ItemLoot[] | undefined {
  if (v === undefined) return undefined;
  if (!Array.isArray(v)) throw new Error("loot inválido");
  const itens = v.map((x): ItemLoot => {
    const i = obj(x) ? itemLootValido({ id: String(x.id ?? ""), cd: !x.moeda && cdValida(x.cd) ? x.cd : undefined, teste: typeof x.teste === "string" ? x.teste : undefined, itemId: typeof x.itemId === "string" ? x.itemId : undefined, baseItemId: typeof x.baseItemId === "string" && x.baseItemId ? x.baseItemId : undefined, moeda: x.moeda as Moeda | undefined, nome: typeof x.nome === "string" ? x.nome : "", quantidade: x.quantidade as number, descricao: typeof x.descricao === "string" ? x.descricao : undefined, apelido: typeof x.apelido === "string" ? x.apelido : undefined, descobertaId: typeof x.descobertaId === "string" && x.descobertaId ? x.descobertaId : undefined }) : undefined;
    if (!i) throw new Error("item de loot inválido");
    return i;
  });
  if (new Set(itens.map(i => i.id)).size !== itens.length) throw new Error("itens de loot repetidos");
  return itens;
}
export function lerRecipientes(v: unknown): Recipiente[] | undefined {
  if (v === undefined) return undefined;
  if (!Array.isArray(v)) throw new Error("recipientes inválidos");
  const r = v.map((x): Recipiente => {
    if (!obj(x) || typeof x.id !== "string" || !x.id || typeof x.nome !== "string" || !x.nome.trim()) throw new Error("recipiente inválido");
    const d = typeof x.descricao === "string" && x.descricao.trim() ? x.descricao.trim().slice(0, 300) : undefined;
    const tipo = TIPOS_DE_RECIPIENTE.find(t => t === x.tipo);
    return { id: x.id, nome: x.nome.trim().slice(0, 60), ...(d ? { descricao: d } : {}), itens: lerItensLoot(x.itens ?? []) ?? [], ...(tipo ? { tipo } : {}), ...(typeof x.imagem === "string" && x.imagem.length <= 600 && (x.imagem.startsWith("storage:") || x.imagem.startsWith("https:")) ? { imagem: x.imagem } : {}), ...(cdValida(x.cdDescobrir) ? { cdDescobrir: x.cdDescobrir } : {}), ...(cdValida(x.cdAbrir) ? { cdAbrir: x.cdAbrir } : {}), ...(typeof x.notas === "string" && x.notas.trim() ? { notas: x.notas.trim().slice(0, 2000) } : {}) };
  });
  if (new Set(r.map(x => x.id)).size !== r.length) throw new Error("recipientes repetidos");
  return r;
}
export function lerLinhasLoot(v: unknown): LinhaLoot[] | undefined {
  if (v === undefined) return undefined;
  if (!Array.isArray(v)) throw new Error("loot atual inválido");
  const linhas = v.map((x): LinhaLoot => {
    if (!obj(x) || typeof x.id !== "string" || !x.id || typeof x.lootId !== "string" || typeof x.nome !== "string" || !x.nome.trim() || !obj(x.origem)) throw new Error("linha de loot inválida");
    const o = x.origem; let origem: OrigemLoot;
    if (o.tipo === "criatura" && typeof o.criaturaId === "string") origem = { tipo: "criatura", criaturaId: o.criaturaId };
    else if (o.tipo === "recipiente" && typeof o.recipienteId === "string") origem = { tipo: "recipiente", recipienteId: o.recipienteId };
    else if (o.tipo === "recompensa") origem = { tipo: "recompensa", ...(typeof o.armazenamentoId === "string" && typeof o.nome === "string" ? { armazenamentoId: o.armazenamentoId, nome: o.nome } : {}) };
    else throw new Error("origem de loot inválida");
    const q = x.quantidade, c = x.coletada, d = x.distribuida;
    if (typeof q !== "number" || !Number.isSafeInteger(q) || q < 1 || typeof c !== "number" || !Number.isSafeInteger(c) || c < 0 || c > q || typeof d !== "number" || !Number.isSafeInteger(d) || d < 0 || d > c) throw new Error("quantidades de loot inválidas");
    if (x.moeda !== undefined && !MOEDAS_DA_LINHA.includes(x.moeda as string)) throw new Error("moeda inválida");
    const desc = typeof x.descricao === "string" && x.descricao.trim() ? x.descricao.trim().slice(0, 300) : undefined;
    return { id: x.id, lootId: x.lootId, origem, ...(!x.moeda && cdValida(x.cd) ? { cd: x.cd } : {}), ...(!x.moeda && cdValida(x.cd) && typeof x.teste === "string" && testeValido(x.teste) ? { teste: x.teste.trim() } : {}), ...(typeof x.itemId === "string" && x.itemId ? { itemId: x.itemId } : {}), ...(typeof x.baseItemId === "string" && x.baseItemId ? { baseItemId: x.baseItemId } : {}), ...(typeof x.imageId === "string" && x.imageId ? { imageId: x.imageId } : {}), ...(x.moeda ? { moeda: x.moeda as Moeda } : {}), nome: x.nome.trim().slice(0, 80), ...(desc ? { descricao: desc } : {}), quantidade: q, ...(x.encontrado === true ? { encontrado: true } : {}), coletada: c, distribuida: d, ...(typeof x.descobertaId === "string" && x.descobertaId ? { descobertaId: x.descobertaId } : {}),
      ...(typeof x.entregue === "number" && Number.isSafeInteger(x.entregue) && x.entregue > 0 && x.entregue <= d ? { entregue: x.entregue } : {}) };
  });
  if (new Set(linhas.map(l => l.id)).size !== linhas.length) throw new Error("linhas de loot repetidas");
  return linhas;
}

// ---------------------------------------------------------------- estado atual
const nova = (o: OrigemLoot, i: ItemLoot): LinhaLoot => ({ id: idLinha(o, i.id), lootId: i.id, origem: o, ...(o.tipo === "criatura" && i.cd !== undefined ? { cd: i.cd, ...(i.teste ? { teste: i.teste } : {}) } : {}), ...(i.itemId ? { itemId: i.itemId } : {}), ...(i.baseItemId ? { baseItemId: i.baseItemId } : {}), ...(i.imageId ? { imageId: i.imageId } : {}), ...(i.apelido ? { apelido: i.apelido } : {}), ...(i.moeda ? { moeda: paraLinha(i).moeda } : {}), nome: i.moeda ? ROTULO_MOEDA[paraLinha(i).moeda!] : i.nome, ...(i.descricao ? { descricao: i.descricao } : {}), ...(i.descobertaId ? { descobertaId: i.descobertaId } : {}), quantidade: paraLinha(i).quantidade, coletada: 0, distribuida: 0 });

/** Linhas que a configuração original prevê para o estado atual (criaturas existentes, recipientes e recompensas). */
export function linhasPrevistas(enc: FonteLoot): LinhaLoot[] {
  const r: LinhaLoot[] = [];
  for (const c of enc.atual?.criaturas ?? []) {
    const p = enc.participantes.find(p => p.id === c.participanteId);
    const n = c.id.slice(c.id.lastIndexOf("#") + 1);
    for (const i of p?.individuais?.[n]?.loot ?? p?.loot ?? []) r.push(nova({ tipo: "criatura", criaturaId: c.id }, i));
  }
  for (const rec of enc.recipientes ?? []) for (const i of rec.itens) r.push(nova({ tipo: "recipiente", recipienteId: rec.id }, i));
  for (const i of enc.recompensas ?? []) r.push(nova({ tipo: "recompensa" }, i));
  return r;
}
/** Acrescenta ao estado atual as linhas que ainda não existem (itens novos na configuração, criaturas novas). Nunca altera nem remove linhas existentes: o que já foi coletado/distribuído é preservado. */
export function completarLinhas(enc: FonteLoot): LinhaLoot[] {
  const atuais = enc.atual?.loot ?? [], previstas = linhasPrevistas(enc), tem = new Set(atuais.map(l => l.id));
  const novas = previstas.filter(l => !tem.has(l.id));
  // a base escolhida depois, na preparação, chega à linha que ainda não foi distribuída (as quantidades não mudam)
  const bases = new Map(previstas.map(l => [l.id, l.baseItemId]));
  let mudou = false;
  const comBase = atuais.map(l => { const base = bases.get(l.id); if (!base || l.distribuida > 0 || l.baseItemId === base) return l; mudou = true; return { ...l, baseItemId: base }; });
  return novas.length || mudou ? [...comBase, ...novas] : atuais;
}

/** Loot ainda não entregue que mantém o encontro em aberto. O loot de criatura viva não conta aqui (a criatura viva já é pendência). */
export function pendenciasLoot(enc: FonteLoot): string[] {
  const vivas = new Set((enc.atual?.criaturas ?? []).filter(c => c.situacao === "viva").map(c => c.id));
  const n = (enc.atual?.loot ?? []).filter(l => restante(l) > 0 && estadoObtencao(enc, l) !== "nao_obtido" && !(l.origem.tipo === "criatura" && vivas.has(l.origem.criaturaId))).length;
  return n ? [`${n} item(ns) de loot sem distribuir`] : [];
}

type Ajuste = (l: LinhaLoot) => LinhaLoot | undefined;
function ajustar<E extends FonteLoot>(enc: E, id: string, f: Ajuste): E {
  const linhas = enc.atual?.loot; const k = linhas?.findIndex(l => l.id === id) ?? -1;
  if (!enc.atual || !linhas || k < 0) return enc;
  const novo = f(linhas[k]); if (!novo) return enc;
  return { ...enc, atual: { ...enc.atual, loot: linhas.map((l, j) => (j === k ? novo : l)) } };
}
/** O mestre marca que o jogador achou o item (ainda não coletado). */
export const marcarEncontrado = <E extends FonteLoot>(enc: E, id: string, encontrado: boolean): E => ajustar(enc, id, l => {
  if (l.coletada > 0) return undefined;   // já coletado: o estado é derivado das quantidades
  const { encontrado: _e, ...resto } = l; void _e; return encontrado ? { ...resto, encontrado: true } : resto;
});
/** Coleta parcial: soma (ou subtrai, para corrigir) `delta` à quantidade coletada. Nunca abaixo do já distribuído nem acima do total. Coletar implica "encontrado". */
export const ajustarColeta = <E extends FonteLoot>(enc: E, id: string, delta: number): E => ajustar(enc, id, l => {
  const c = l.coletada + delta; if (!Number.isSafeInteger(delta) || delta === 0 || c < l.distribuida || c > l.quantidade) return undefined;
  return { ...l, coletada: c, ...(c > 0 ? { encontrado: true } : {}) };
});
/** Distribuição parcial (registro de entrega): só do que já foi coletado. A entrega automática ao inventário é etapa futura. */
export const ajustarDistribuicao = <E extends FonteLoot>(enc: E, id: string, delta: number): E => ajustar(enc, id, l => {
  const d = l.distribuida + delta; if (!Number.isSafeInteger(delta) || delta === 0 || d < (l.entregue ?? 0) || d > l.coletada) return undefined;
  return { ...l, distribuida: d };
});
export const totalDistribuido = (enc: FonteLoot) => (enc.atual?.loot ?? []).filter(l => l.distribuida > 0).length;

/** Descobertas são exemplares únicos: uma cópia do encontro nunca as leva. */
export const semDescobertas = <T extends { descobertaId?: string }>(itens: readonly T[]): T[] => itens.filter(i => !i.descobertaId);
export const participanteSemDescobertas = <P extends { loot?: ItemLoot[]; individuais?: Record<string, { loot?: ItemLoot[] }> }>(p: P): P => ({
  ...p,
  ...(p.loot ? { loot: semDescobertas(p.loot) } : {}),
  ...(p.individuais ? { individuais: Object.fromEntries(Object.entries(p.individuais).map(([k, v]) => [k, v.loot ? { ...v, loot: semDescobertas(v.loot) } : v])) } : {}),
});

