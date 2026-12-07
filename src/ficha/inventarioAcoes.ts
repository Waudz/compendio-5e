import { nivelNaClasse } from "../criador/classes-do-personagem";
// Consumo e transferência de itens em funções puras: o espelho das funções do banco (`usar_consumivel` e `transferir_item`, migração 0014),
// usado pelo armazenamento local e pela API em memória. Tudo ou nada: em erro, nenhuma ficha muda.
import type { CharacterDraft, InventoryEntry } from "../rules/character-domain";
import { srdItem } from "../catalogue/srd-2014-items";
import { aplicarAcao, comVitais, vitaisDoDraft } from "../vitais/vitais";
import { comEstado, lerEstadoJogo, MAX_CONCEDIDOS, MAX_HISTORICO } from "./estadoJogo";

const falha = (erro: string) => ({ ok: false as const, erro });
const comMovimento = (d: CharacterDraft, texto: string, itemId: string | undefined, agora: Date) =>
  comEstado(d, { historico: [{ em: agora.toISOString(), texto, ...(itemId ? { itemId } : {}) }, ...lerEstadoJogo(d).historico].slice(0, MAX_HISTORICO) });
const trocar = (d: CharacterDraft, id: string, novo: InventoryEntry | null): CharacterDraft => ({ ...d, inventory: d.inventory.flatMap(i => (i.id !== id ? [i] : novo ? [novo] : [])) });

export function consumirItem(draft: CharacterDraft, instancia: string, cura: number, maximo: number, agora = new Date()): { ok: true; draft: CharacterDraft } | { ok: false; erro: string } {
  const item = draft.inventory.find(i => i.id === instancia);
  if (!item) return falha("Este item não está mais no inventário. Nada foi alterado.");
  if (!Number.isSafeInteger(cura) || cura < 0) return falha("Operação inválida. Nada foi alterado.");
  const antes = vitaisDoDraft(draft);
  if (cura > 0 && antes.morte.falhas >= 3) return falha("Este personagem está morto: um consumível não o traz de volta. Nada foi alterado.");
  const depois = cura > 0 ? aplicarAcao(antes, { tipo: "cura", valor: cura, maximo }) : antes;
  const semItem = trocar(draft, instancia, item.quantity > 1 ? { ...item, quantity: item.quantity - 1 } : null);
  const ganho = depois.pv - antes.pv;
  return { ok: true, draft: comMovimento(comVitais(semItem, depois), ganho > 0 ? `Usou {item}: +${ganho} PV` : "Usou {item}", item.itemId, agora) };
}

/** Cura outro personagem com um item de quem usa (espelho de `usar_consumivel_em`). */
export function curarOutro(origem: CharacterDraft, alvo: CharacterDraft, instancia: string, cura: number, nomeAlvo: string, nomeOrigem: string, agora = new Date()):
  { ok: true; origem: CharacterDraft; destino: CharacterDraft } | { ok: false; erro: string } {
  const item = origem.inventory.find(i => i.id === instancia);
  if (!item) return falha("Este item não está mais no inventário. Nada foi alterado.");
  if (!Number.isSafeInteger(cura) || cura < 1) return falha("Operação inválida. Nada foi alterado.");
  if (!alvo.pvMaximo) return falha(ERRO_MAXIMO_DO_ALVO);
  const antes = vitaisDoDraft(alvo);
  if (antes.morte.falhas >= 3) return falha("Este personagem está morto: um consumível não o traz de volta. Nada foi alterado.");
  const depois = aplicarAcao(antes, { tipo: "cura", valor: cura, maximo: alvo.pvMaximo });
  const semItem = trocar(origem, instancia, item.quantity > 1 ? { ...item, quantity: item.quantity - 1 } : null);
  return { ok: true, origem: comMovimento(semItem, `Usou {item} em ${nomeAlvo}`, item.itemId, agora),
    destino: comMovimento(comVitais(alvo, depois), `Recebeu cura de ${nomeOrigem} ({item}): +${depois.pv - antes.pv} PV`, item.itemId, agora) };
}
export type ModoDasMaos = "curar" | "neutralizar";
/** Cura pelas Mãos em outro personagem (a mesma regra da função curar_com_maos): no alvo mudam só os PV e o histórico. */
export function curarComMaosEmOutro(origem: CharacterDraft, alvo: CharacterDraft, pontos: number, modo: ModoDasMaos, nomeAlvo: string, nomeOrigem: string, agora = new Date()):
  { ok: true; origem: CharacterDraft; destino: CharacterDraft } | { ok: false; erro: string } {
  const gasto = origem.spentResources["lay-on-hands"] ?? 0, reserva = 5 * nivelNaClasse(origem, "paladin");
  if (!Number.isSafeInteger(pontos) || pontos < 1 || (modo === "neutralizar" && pontos !== 5)) return falha("Operação inválida. Nada foi alterado.");
  if (pontos > reserva - gasto) return falha(`A reserva tem só ${Math.max(0, reserva - gasto)} pontos. Nada foi alterado.`);
  const antes = vitaisDoDraft(alvo);
  if (antes.morte.falhas >= 3) return falha("Este personagem está morto: a cura não o traz de volta. Nada foi alterado.");
  if (modo === "curar" && !alvo.pvMaximo) return falha(ERRO_MAXIMO_DO_ALVO);
  const depois = modo === "curar" ? aplicarAcao(antes, { tipo: "cura", valor: pontos, maximo: alvo.pvMaximo! }) : antes;
  const texto = modo === "curar" ? `Cura pelas Mãos: ${pontos} pontos` : "Cura pelas Mãos: neutralizou veneno ou doença (5 pontos)";
  const paga = { ...origem, spentResources: { ...origem.spentResources, "lay-on-hands": gasto + pontos } };
  return { ok: true, origem: comMovimento(paga, `${texto} em ${nomeAlvo}`, undefined, agora),
    destino: comMovimento(modo === "curar" ? comVitais(alvo, depois) : alvo, modo === "curar" ? `Recebeu Cura pelas Mãos de ${nomeOrigem}: +${depois.pv - antes.pv} PV` : `${nomeOrigem} neutralizou um veneno ou doença com Cura pelas Mãos`, undefined, agora) };
}

export const ERRO_MAXIMO_DO_ALVO = "O PV máximo desse personagem ainda não está registrado. Quem o controla precisa abrir a ficha uma vez. Nada foi alterado.";

export function transferirEntre(origem: CharacterDraft, destino: CharacterDraft, instancia: string, quantidade: number, nomeDestino: string, novoId: () => string, agora = new Date()):
  { ok: true; origem: CharacterDraft; destino: CharacterDraft } | { ok: false; erro: string } {
  const item = origem.inventory.find(i => i.id === instancia);
  if (!item) return falha("Este item não está mais no inventário. Nada foi alterado.");
  if (!Number.isSafeInteger(quantidade) || quantidade < 1 || quantidade > item.quantity) return falha("Quantidade indisponível. Nada foi alterado.");
  const inteira = quantidade === item.quantity;
  const id = !inteira || destino.inventory.some(i => i.id === instancia) ? novoId() : instancia;
  const { attuned: _sintonia, ...enviado } = item;   // a sintonização é do personagem, não do objeto
  const concedidos = lerEstadoJogo(origem).concedidos;
  const viajam = inteira ? concedidos.filter(c => c.itemInstancia === instancia).map(c => ({ ...c, itemInstancia: id })) : [];
  const noDestino = lerEstadoJogo(destino).concedidos;
  if (noDestino.length + viajam.length > MAX_CONCEDIDOS) return falha("O destinatário não tem espaço para as concessões deste item. Nada foi alterado.");
  let de = trocar(origem, instancia, inteira ? null : { ...item, quantity: item.quantity - quantidade });
  if (viajam.length) de = comEstado(de, { concedidos: concedidos.filter(c => c.itemInstancia !== instancia) });
  let para: CharacterDraft = { ...destino, inventory: [...destino.inventory, { ...enviado, id, quantity: quantidade, equipped: false, origin: "acquired" }] };
  if (viajam.length) para = comEstado(para, { concedidos: [...noDestino, ...viajam] });
  return { ok: true,
    origem: comMovimento(de, `Enviou ${quantidade}× {item} para ${nomeDestino}`, item.itemId, agora),
    destino: comMovimento(para, `Recebeu ${quantidade}× {item} de ${origem.name.trim() || "outro personagem"}`, item.itemId, agora) };
}

export const LIMITE_SINTONIA = 3;
/** Espelho de `codex_attune`: no máximo três exemplares, sem duas cópias do mesmo item; numa pilha, separa uma unidade. */
export function sintonizarItem(draft: CharacterDraft, instancia: string, ativa: boolean, novoId: () => string, agora = new Date()): { ok: true; draft: CharacterDraft } | { ok: false; erro: string } {
  const item = draft.inventory.find(i => i.id === instancia);
  if (!item) return falha("Este item não está mais no inventário. Nada foi alterado.");
  const { attuned: _marca, ...semMarca } = item;
  if (!ativa) return { ok: true, draft: comMovimento(trocar(draft, instancia, semMarca), "Encerrou a sintonização de {item}", item.itemId, agora) };
  if (item.attuned) return { ok: true, draft };
  if (item.itemId.startsWith("unid-")) return falha("Identifique o item antes de sintonizar.");
  if (!srdItem(item.itemId)?.sintonia) return falha("Este item não exige sintonização.");
  const atuais = draft.inventory.filter(i => i.attuned);
  if (atuais.length >= LIMITE_SINTONIA) return falha(`Limite de ${LIMITE_SINTONIA} itens sintonizados. Encerre uma sintonização antes.`);
  if (atuais.some(i => i.itemId === item.itemId)) return falha("Não é possível sintonizar duas cópias do mesmo item.");
  let proximo = item.quantity > 1 ? trocar(draft, instancia, { ...item, quantity: item.quantity - 1 }) : trocar(draft, instancia, { ...item, attuned: true });
  if (item.quantity > 1) proximo = { ...proximo, inventory: [...proximo.inventory, { ...item, id: novoId(), quantity: 1, attuned: true }] };
  return { ok: true, draft: comMovimento(proximo, "Sintonizou {item}", item.itemId, agora) };
}

