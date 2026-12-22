// Receitas de fabricação da campanha: o mestre cadastra "estes ingredientes viram este produto" e fabrica para um personagem.
// Funções puras, sem tela. A gravação é a tabela `campaign_recipes` e a fabricação é `codex_craft` (migração 0103): só o mestre.
export type ItemDaReceita = { itemId: string; nome: string; quantidade: number };
export type Receita = { id: string; nome: string; produto: ItemDaReceita; ingredientes: ItemDaReceita[]; /** Teste que o personagem faz, só como lembrete para o mestre. */ pericia?: string; cd?: number; nota?: string };
export type Receitas = Record<string, Receita>;

export const MAX_INGREDIENTES = 12, MAX_RECEITAS = 200;
const ID_DE_ITEM = /^[a-z0-9]+([.-][a-z0-9]+)*$/;
const txt = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const inteiro = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max ? v : undefined);
const lerItem = (x: unknown): ItemDaReceita | undefined => {
  if (!x || typeof x !== "object") return undefined;
  const o = x as Record<string, unknown>, itemId = txt(o.itemId, 200), nome = txt(o.nome, 80), quantidade = inteiro(o.quantidade, 1, 1000);
  return ID_DE_ITEM.test(itemId) && !itemId.startsWith("unid-") && nome && quantidade ? { itemId, nome, quantidade } : undefined;
};

/** Leitura defensiva (JSON do servidor): descarta o que for inválido, nunca lança. */
export function lerReceitas(v: unknown): Receitas {
  const bruto = v && typeof v === "object" ? (v as { receitas?: unknown }).receitas ?? v : {}, saida: Receitas = {};
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return saida;
  for (const [chave, r] of Object.entries(bruto as Record<string, unknown>).slice(0, MAX_RECEITAS)) {
    if (!/^[A-Za-z0-9-]{1,60}$/.test(chave) || !r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>, nome = txt(o.nome, 80), produto = lerItem(o.produto);
    const ingredientes = Array.isArray(o.ingredientes) ? o.ingredientes.slice(0, MAX_INGREDIENTES).flatMap(i => lerItem(i) ?? []) : [];
    const unicos = ingredientes.filter((i, n) => ingredientes.findIndex(j => j.itemId === i.itemId) === n);
    if (!nome || !produto || !unicos.length) continue;
    const cd = inteiro(o.cd, 1, 40), pericia = txt(o.pericia, 40), nota = txt(o.nota, 600);
    saida[chave] = { id: chave, nome, produto, ingredientes: unicos, ...(pericia ? { pericia } : {}), ...(cd ? { cd } : {}), ...(nota ? { nota } : {}) };
  }
  return saida;
}

export type Conferencia = { itemId: string; nome: string; precisa: number; tem: number };
/** Quanto de cada ingrediente o inventário tem. Equipado e item sem identificar não contam (o servidor confere do mesmo jeito). */
export function conferirIngredientes(receita: Receita, inventario: readonly { itemId?: string; quantity?: number; equipped?: boolean }[]): Conferencia[] {
  return receita.ingredientes.map(i => ({ itemId: i.itemId, nome: i.nome, precisa: i.quantidade,
    tem: inventario.filter(e => e.itemId === i.itemId && !e.equipped && typeof e.quantity === "number").reduce((s, e) => s + e.quantity!, 0) }));
}
export const podeFabricar = (c: readonly Conferencia[]) => c.length > 0 && c.every(x => x.tem >= x.precisa);
/** Quantas vezes o inventário aguenta a receita. */
export const vezesPossiveis = (c: readonly Conferencia[]) => (c.length ? Math.min(...c.map(x => Math.floor(x.tem / x.precisa))) : 0);

/** Valida o formulário e devolve a receita pronta ou a mensagem do que falta. */
export function montarReceita(id: string, f: { nome: string; produto?: ItemDaReceita; ingredientes: ItemDaReceita[]; pericia?: string; cd?: string; nota?: string }): { ok: true; receita: Receita } | { ok: false; erro: string } {
  const nome = f.nome.trim();
  if (!nome) return { ok: false, erro: "Dê um nome à receita." };
  if (!f.produto) return { ok: false, erro: "Escolha o item que a receita produz." };
  if (!f.ingredientes.length) return { ok: false, erro: "Inclua ao menos um ingrediente." };
  if (f.ingredientes.some(i => i.itemId === f.produto!.itemId)) return { ok: false, erro: "O produto não pode ser um dos ingredientes." };
  const cd = f.cd?.trim() ? Number(f.cd) : undefined;
  if (cd !== undefined && !(Number.isInteger(cd) && cd >= 1 && cd <= 40)) return { ok: false, erro: "A CD vai de 1 a 40." };
  const receita = lerReceitas({ [id]: { nome, produto: f.produto, ingredientes: f.ingredientes, pericia: f.pericia, cd, nota: f.nota } })[id];
  return receita ? { ok: true, receita } : { ok: false, erro: "Confira os itens e as quantidades." };
}
