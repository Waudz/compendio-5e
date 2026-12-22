import { lerObtencao, lerResultados, type Obtencao } from "./loot";
import type { ModTemporario } from "./ficha/estadoJogo";
import { habilidadesDaInstanciaSchema, type HabilidadesDaInstancia } from "./catalogue/sistemas/dnd5e-2014/esquemas";
import { agirNaCriatura, lerExaustao, lerModificadores, type AcaoCriatura } from "./vitais/criatura";
// Lógica do rastreador de iniciativa e dos encontros preparados: pura, sem cálculo de regras de D&D e sem React; CA é só um dado opcional de exibição.
// Comportamento reaproveitado do Compêndio 1.0 (js/iniciativa.js): ordem por iniciativa, turno e rodada, dano/cura limitados ao PV máximo, remoção e limpeza.
import { lerItensLoot, lerLinhasLoot, lerRecipientes, participanteSemDescobertas, semDescobertas, type ItemLoot, type LinhaLoot, type Recipiente } from "./loot";
export type Lado = "aliado" | "inimigo" | "neutro";
/** Referência opcional a um conteúdo do catálogo ou da campanha (guardada por id estável, nunca por nome). */
/** `npc`: NPC com ficha de criatura (estado persistente na identidade dele). Com ficha de personagem, ele entra como `personagem`. */
export type RefCombate = { tipo: "monstro" | "personagem" | "npc"; id: string };
/** Vínculo estável entre um combatente e a criatura do encontro que o originou (ids, nunca nomes). Um combate pode misturar criaturas de vários encontros. */
export type VinculoEncontro = { encontroId: string; criaturaId: string };
/** Efeito de combate com prazo (Queimando, Bênção, Concentração…). Vive no combate, não na ficha. `restantes` conta rodadas deste combatente; sem ele, dura até alguém remover. */
export type EfeitoCombate = { id: string; nome: string; origem?: string; cd?: number; restantes?: number; nota?: string; personalizado?: true };
export type Combatente = { id: string; nome: string; iniciativa?: number; desempate?: number; lado: Lado; pv?: number; pvMax?: number; ca?: number; notas?: string; condicoes?: string[]; ref?: RefCombate; encontro?: VinculoEncontro; /** Só criaturas sem ficha (a ficha é a fonte de personagens e NPCs). */ temp?: number; exaustao?: number; modificadores?: ModTemporario[]; efeitos?: EfeitoCombate[] };
export type EstadoCombate = { combatentes: Combatente[]; turno: string | null; rodada: number; preparando?: true };
/** Criatura de um encontro: cópia editável (nome, quantidade, PV, CA, notas); nunca altera o catálogo. `ref` guarda só a origem (Bestiário). */
export type PersonalizacaoCriatura = { nome?: string; pv?: number; ca?: number; notas?: string; obtencao?: Obtencao; loot?: ItemLoot[] };
export type ParticipanteEncontro = { id: string; nome: string; quantidade: number; /** Ações e características próprias desta criatura; ausente = as do Bestiário. Nunca altera o registro original. */ habilidades?: HabilidadesDaInstancia; pv?: number; ca?: number; notas?: string; ref?: RefCombate; loot?: ItemLoot[]; obtencao?: Obtencao; /** Iniciativa já definida na preparação. */ iniciativa?: number; individuais?: Record<string, PersonalizacaoCriatura> };
/** Ciclo de vida do encontro. Ausente em encontros antigos = "preparado". */
export type EstadoEncontro = "preparado" | "em_andamento" | "em_combate" | "concluido";
/** Uma criatura concreta (instância) do estado atual. `id` é estável (`<participanteId>#<n>`) e é o que o combate referencia. */
export type CriaturaAtual = { id: string; participanteId: string; nome: string; pv?: number; pvMax?: number; temp?: number; ca?: number; notas?: string; iniciativa?: number; condicoes?: string[]; exaustao?: number; modificadores?: ModTemporario[]; situacao: "viva" | "derrotada"; noCombate?: boolean; resultadosObtencao?: number[] };
/** Estado atual (jogo em andamento), separado da configuração original (`participantes`). A entrega de loot/recipientes acrescenta aqui os campos de itens. */
export type SituacaoAtual = { criaturas: CriaturaAtual[]; loot?: LinhaLoot[]; distribuicoes?: string[] };
/** Configuração original = nome, descrição e `participantes`; estado atual = `estado` e `atual`. Jogar nunca altera a configuração original. */
export type Encontro = { id: string; nome: string; descricao?: string; participantes: ParticipanteEncontro[]; recompensas?: ItemLoot[]; recipientes?: Recipiente[]; /** Recipientes cadastrados no Compêndio (ids de `codex_storages`): só a referência fica aqui, o conteúdo continua no recipiente original. */ armazenamentos?: string[]; estado?: EstadoEncontro; atual?: SituacaoAtual; selecao?: string[]; /** Só no envio à Iniciativa (nunca gravado): iniciativa escolhida de cada criatura, por id. */ iniciativas?: Record<string, number> };

export const combateVazio = (): EstadoCombate => ({ combatentes: [], turno: null, rodada: 1, preparando: true });
export const novoId = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);

/** Maior iniciativa primeiro. Séries numeradas empatadas seguem ordem natural. */
const nomesNumerados = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" });
export const ordenar = (c: readonly Combatente[]): Combatente[] => [...c].sort((a, b) => (b.iniciativa ?? -Infinity) - (a.iniciativa ?? -Infinity) || (a.desempate ?? Infinity) - (b.desempate ?? Infinity) || nomesNumerados.compare(a.nome, b.nome));

export function adicionar(e: EstadoCombate, c: Omit<Combatente, "id"> & { id?: string }): EstadoCombate {
  const nome = c.nome.trim(); if (!nome) return e;
  if ((c.pvMax !== undefined && (!Number.isSafeInteger(c.pvMax) || c.pvMax < 1)) || (c.pv !== undefined && !Number.isSafeInteger(c.pv)) || (c.id !== undefined && (!c.id.trim() || e.combatentes.some(x => x.id === c.id)))) return e;
  const pvMax = c.pvMax;
  const novo: Combatente = { id: c.id ?? novoId(), nome, ...(Number.isFinite(c.iniciativa) ? { iniciativa: c.iniciativa } : {}), lado: c.lado, ...(pvMax ? { pv: Math.min(Math.max(0, Math.floor(c.pv ?? pvMax)), pvMax), pvMax } : {}), ...(c.ca ? { ca: c.ca } : {}), ...(c.notas ? { notas: c.notas } : {}), ...(c.condicoes?.length ? { condicoes: [...c.condicoes] } : {}), ...(c.ref ? { ref: c.ref } : {}), ...(c.encontro ? { encontro: c.encontro } : {}), ...(c.temp ? { temp: c.temp } : {}), ...(c.exaustao ? { exaustao: c.exaustao } : {}), ...(c.modificadores?.length ? { modificadores: c.modificadores } : {}), ...(c.efeitos?.length ? { efeitos: c.efeitos } : {}) };
  const combatentes = ordenar([...e.combatentes, novo]);
  const turno = e.preparando ? null : e.turno ?? combatentes.find(apto)?.id ?? null;
  return { ...e, combatentes, turno };
}
export function remover(e: EstadoCombate, id: string): EstadoCombate {
  const ordem = ordenar(e.combatentes), i = ordem.findIndex(c => c.id === id); if (i < 0) return e;
  const resto = ordem.filter(c => c.id !== id);
  const seguintes = [...ordem.slice(i + 1), ...ordem.slice(0, i)];
  const turno = e.turno !== id ? e.turno : seguintes.find(c => Number.isFinite(c.iniciativa))?.id ?? null;
  // Retirar o último no turno consome esse turno e volta ao primeiro da próxima rodada.
  const voltaAoInicio = e.turno === id && turno !== null && ordem.findIndex(c => c.id === turno) < i;
  return { ...e, combatentes: resto, turno, rodada: turno === null ? 1 : e.rodada + (voltaAoInicio ? 1 : 0), ...(turno === null ? { preparando: true } : {}) };
}
export function definirIniciativa(e: EstadoCombate, id: string, valor: number): EstadoCombate {
  if (!Number.isFinite(valor)) return e;
  return { ...e, combatentes: ordenar(e.combatentes.map(c => (c.id === id ? { ...c, iniciativa: valor, desempate: undefined } : c))) };
}
/** Ajusta a ordem dentro de um empate sem mudar o resultado da rolagem. */
export function moverNoEmpate(e: EstadoCombate, id: string, direcao: -1 | 1): EstadoCombate {
  const iniciativa = e.combatentes.find(c => c.id === id)?.iniciativa;
  if (iniciativa === undefined) return e;
  const grupo = ordenar(e.combatentes.filter(c => c.iniciativa === iniciativa));
  const de = grupo.findIndex(c => c.id === id), para = de + direcao;
  if (para < 0 || para >= grupo.length) return e;
  [grupo[de], grupo[para]] = [grupo[para], grupo[de]];
  const posicoes = new Map(grupo.map((c, i) => [c.id, i]));
  return { ...e, combatentes: ordenar(e.combatentes.map(c => posicoes.has(c.id) ? { ...c, desempate: posicoes.get(c.id) } : c)) };
}
/** `delta` negativo = dano, positivo = cura. O PV fica entre 0 e o máximo. Sem PV cadastrado, não faz nada. */
export const renomearCombatente = (e: EstadoCombate, id: string, nome: string): EstadoCombate => { const n = nome.trim(); return n && n.length <= 60 ? { ...e, combatentes: e.combatentes.map(c => (c.id === id ? { ...c, nome: n } : c)) } : e; };
export const mudarLado = (e: EstadoCombate, id: string, lado: Lado): EstadoCombate => ({ ...e, combatentes: e.combatentes.map(c => (c.id === id ? { ...c, lado } : c)) });
/** Derrota (0 PV) ou restaura os PV de quem não tem ficha. */
export const definirPvCombatente = (e: EstadoCombate, id: string, pv: number): EstadoCombate => ({ ...e, combatentes: e.combatentes.map(c => (c.id === id && c.pvMax ? { ...c, pv: Math.min(c.pvMax, Math.max(0, Math.trunc(pv))) } : c)) });
export function alterarPv(e: EstadoCombate, id: string, delta: number): EstadoCombate {
  if (!Number.isFinite(delta)) return e;
  return { ...e, combatentes: e.combatentes.map(c => (c.id === id && c.pvMax ? { ...c, pv: Math.min(c.pvMax, Math.max(0, (c.pv ?? c.pvMax) + Math.trunc(delta))) } : c)) };
}
/** Quem ainda age: inimigo ou neutro sem PV sai da ordem de turnos (continua na lista). Aliados a 0 PV seguem, pelos testes de morte. */
export const apto = (c: Combatente) => c.lado === "aliado" || !c.pvMax || ((c.pv ?? c.pvMax) > 0 && (c.exaustao ?? 0) < 6);
/** Passa o turno, pulando quem não age; ao dar a volta na ordem, a rodada aumenta. Sem ninguém apto, nada muda.
 *  `inaptos` traz quem a tela já sabe que não age (PV vindos da ficha, mais recentes que os do combate). */
export function proximoTurno(e: EstadoCombate, inaptos?: ReadonlySet<string>): EstadoCombate {
  if (e.preparando) return e;
  const ordem = ordenar(e.combatentes), age = (c: Combatente) => Number.isFinite(c.iniciativa) && (inaptos ? !inaptos.has(c.id) : apto(c));
  if (!ordem.some(age)) return e;
  const i = ordem.findIndex(c => c.id === e.turno);
  for (let k = i + 1; k < i + 1 + ordem.length; k++) {
    const c = ordem[k % ordem.length];
    if (age(c)) return { ...contarEfeitos(e, i >= 0 ? ordem[i].id : null), turno: c.id, rodada: e.rodada + (i >= 0 && k >= ordem.length ? 1 : 0) };
  }
  return e;
}
/** Volta ao turno anterior; ao recuar do primeiro da ordem, vai ao último e a rodada diminui (nunca abaixo de 1). */
export function turnoAnterior(e: EstadoCombate, inaptos?: ReadonlySet<string>): EstadoCombate {
  if (e.preparando) return e;
  const ordem = ordenar(e.combatentes), age = (c: Combatente) => Number.isFinite(c.iniciativa) && (inaptos ? !inaptos.has(c.id) : apto(c));
  if (!ordem.some(age)) return e;
  const i = ordem.findIndex(c => c.id === e.turno);
  if (i < 0) return { ...e, turno: ordem.find(age)!.id };
  for (let k = i - 1; k > i - 1 - ordem.length; k--) {
    const c = ordem[(k + ordem.length) % ordem.length];
    if (!age(c)) continue;
    // recuar além do primeiro volta uma rodada; na primeira não há para onde voltar
    return k >= 0 ? { ...e, turno: c.id } : e.rodada > 1 ? { ...e, turno: c.id, rodada: e.rodada - 1 } : e;
  }
  return e;
}
/** Ao fim do turno de quem sofre o efeito, cada rodada com prazo diminui; ao zerar, o efeito some. */
function contarEfeitos(e: EstadoCombate, id: string | null): EstadoCombate {
  if (!id) return e;
  return { ...e, combatentes: e.combatentes.map(c => {
    if (c.id !== id || !c.efeitos?.some(x => x.restantes !== undefined)) return c;
    const efeitos = c.efeitos.flatMap((x): EfeitoCombate[] => x.restantes === undefined ? [x] : x.restantes <= 1 ? [] : [{ ...x, restantes: x.restantes - 1 }]);
    const { efeitos: _antigos, ...resto } = c; void _antigos;
    return efeitos.length ? { ...resto, efeitos } : resto;
  }) };
}
const MAX_EFEITOS = 12;
/** Aplica um efeito (ou troca o de mesmo nome e origem). Validação: nome 1-40, origem/nota curtas, CD 1-40, rodadas 1-600. */
export function aplicarEfeito(e: EstadoCombate, id: string, efeito: Omit<EfeitoCombate, "id">): EstadoCombate {
  const nome = efeito.nome.trim().slice(0, 40); if (!nome) return e;
  const origem = textoOpc(efeito.origem, 60), nota = textoOpc(efeito.nota, 300);
  const cd = Number.isSafeInteger(efeito.cd) && efeito.cd! >= 1 && efeito.cd! <= 40 ? efeito.cd : undefined;
  const restantes = Number.isSafeInteger(efeito.restantes) && efeito.restantes! >= 1 && efeito.restantes! <= 600 ? efeito.restantes : undefined;
  const novo: EfeitoCombate = { id: novoId(), nome, ...(origem ? { origem } : {}), ...(cd ? { cd } : {}), ...(restantes ? { restantes } : {}), ...(nota ? { nota } : {}), ...(efeito.personalizado ? { personalizado: true as const } : {}) };
  return { ...e, combatentes: e.combatentes.map(c => {
    if (c.id !== id) return c;
    const atuais = (c.efeitos ?? []).filter(x => !(x.nome === nome && (x.origem ?? "") === (origem ?? "")));
    return atuais.length >= MAX_EFEITOS ? c : { ...c, efeitos: [...atuais, novo] };
  }) };
}
export function removerEfeito(e: EstadoCombate, id: string, efeitoId: string): EstadoCombate {
  return { ...e, combatentes: e.combatentes.map(c => {
    if (c.id !== id || !c.efeitos) return c;
    const efeitos = c.efeitos.filter(x => x.id !== efeitoId), { efeitos: _antigos, ...resto } = c; void _antigos;
    return efeitos.length ? { ...resto, efeitos } : resto;
  }) };
}
/** Soma ou subtrai rodadas de um efeito com prazo (mínimo 1). */
export function ajustarPrazoDoEfeito(e: EstadoCombate, id: string, efeitoId: string, delta: number): EstadoCombate {
  return { ...e, combatentes: e.combatentes.map(c => c.id !== id || !c.efeitos ? c : { ...c, efeitos: c.efeitos.map(x => x.id !== efeitoId || x.restantes === undefined ? x : { ...x, restantes: Math.min(600, Math.max(1, x.restantes + delta)) }) }) };
}
/** Ação de combate sobre uma criatura sem ficha (dano, cura, temporários, condições, exaustão, modificadores). */
export const agirNoCombatente = (e: EstadoCombate, id: string, acao: AcaoCriatura): EstadoCombate => ({ ...e, combatentes: e.combatentes.map(c => (c.id === id ? agirNaCriatura(c, acao) : c)) });
/** Liga/desliga uma condição (texto livre curto, sem repetição). A lista de condições de cada sistema fica na interface, não aqui. */
export function alternarCondicao(e: EstadoCombate, id: string, condicao: string): EstadoCombate {
  const nome = condicao.trim(); if (!nome || nome.length > 40) return e;
  return { ...e, combatentes: e.combatentes.map(c => {
    if (c.id !== id) return c;
    const atuais = c.condicoes ?? [];
    const novas = atuais.includes(nome) ? atuais.filter(x => x !== nome) : atuais.length >= 16 ? atuais : [...atuais, nome];
    const { condicoes: _antigas, ...resto } = c; void _antigas;
    return novas.length ? { ...resto, condicoes: novas } : resto;
  }) };
}
/** Resultado de uma rolagem de d20 com modificador (para mostrar ao mestre: dado, modificador e total). */
export type Rolagem = { dado: number; modificador: number; total: number };
export function rolarD20(modificador = 0, aleatorio: () => number = Math.random, desvantagem = false): Rolagem {
  const primeiro = 1 + Math.floor(aleatorio() * 20), dado = desvantagem ? Math.min(primeiro, 1 + Math.floor(aleatorio() * 20)) : primeiro, m = Number.isFinite(modificador) ? Math.trunc(modificador) : 0;
  return { dado, modificador: m, total: dado + m };
}
/** "d20 15 + 2 = 17" / "d20 15 − 1 = 14" / "d20 15 = 15". */
export const textoRolagem = (r: Rolagem) => `d20 ${r.dado}${r.modificador ? ` ${r.modificador > 0 ? "+" : "−"} ${Math.abs(r.modificador)}` : ""} = ${r.total}`;
/** Rola 1d20 + modificador para quem ainda não tem a iniciativa definida (ou para qualquer um). `aleatorio` é injetável para teste. */
export function rolarIniciativa(e: EstadoCombate, id: string, modificador = 0, aleatorio: () => number = Math.random): EstadoCombate {
  return definirIniciativa(e, id, rolarD20(modificador, aleatorio).total);
}
export function iniciarCombate(e: EstadoCombate, inaptos?: ReadonlySet<string>): EstadoCombate {
  if (e.combatentes.some(c => !Number.isFinite(c.iniciativa))) return e;
  const primeiro = ordenar(e.combatentes).find(c => inaptos ? !inaptos.has(c.id) : apto(c));
  if (!primeiro) return e;
  const { preparando: _, ...ativo } = e;
  return { ...ativo, rodada: 1, turno: primeiro.id };
}
export const reiniciarRodadas = (e: EstadoCombate): EstadoCombate => e.preparando ? e : iniciarCombate(e);

// ---------------------------------------------------------------- encontros
export function adicionarParticipante(enc: Encontro, p: { nome: string; quantidade: number; pv?: number; ca?: number; notas?: string; ref?: RefCombate }): Encontro {
  const nome = p.nome.trim(); if (!nome) return enc;
  if (!Number.isSafeInteger(p.quantidade) || p.quantidade < 1 || p.quantidade > 50 || (p.pv !== undefined && (!Number.isSafeInteger(p.pv) || p.pv < 1))) return enc;
  const quantidade = p.quantidade;
  return { ...enc, participantes: [...enc.participantes, { id: novoId(), nome, quantidade, ...(p.pv && p.pv > 0 ? { pv: Math.floor(p.pv) } : {}), ...(p.ca && Number.isSafeInteger(p.ca) && p.ca > 0 && p.ca <= 40 ? { ca: p.ca } : {}), ...(textoOpc(p.notas, 500) ? { notas: textoOpc(p.notas, 500) } : {}), ...(p.ref ? { ref: p.ref } : {}) }] };
}
const textoOpc = (v: unknown, max: number): string | undefined => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
/** Edita uma criatura do encontro (só a cópia do encontro). Valores inválidos mantêm o encontro como estava. `pv`/`ca` vazios (null) removem o campo. */
export type EdicaoParticipante = { iniciativa?: number | null; nome?: string; quantidade?: number; pv?: number | null; ca?: number | null; notas?: string };
export function editarParticipante(enc: Encontro, id: string, e: EdicaoParticipante): Encontro {
  const p = enc.participantes.find(x => x.id === id); if (!p) return enc;
  const nome = e.nome === undefined ? p.nome : e.nome.trim();
  if (!nome || nome.length > 60) return enc;
  const quantidade = e.quantidade ?? p.quantidade; if (!Number.isSafeInteger(quantidade) || quantidade < 1 || quantidade > 50) return enc;
  const pv = e.pv === undefined ? p.pv : e.pv; if (pv != null && (!Number.isSafeInteger(pv) || pv < 1)) return enc;
  const ca = e.ca === undefined ? p.ca : e.ca; if (ca != null && (!Number.isSafeInteger(ca) || ca < 1 || ca > 40)) return enc;
  const notas = e.notas === undefined ? p.notas : textoOpc(e.notas, 500);
  const iniciativa = e.iniciativa === undefined ? p.iniciativa : e.iniciativa; if (iniciativa != null && !Number.isSafeInteger(iniciativa)) return enc;
  const novo: ParticipanteEncontro = { ...(iniciativa != null ? { iniciativa } : {}), ...(p.individuais ? { individuais: p.individuais } : {}), ...(p.habilidades ? { habilidades: p.habilidades } : {}), id: p.id, nome, quantidade, ...(pv != null ? { pv } : {}), ...(ca != null ? { ca } : {}), ...(notas ? { notas } : {}), ...(p.ref ? { ref: p.ref } : {}), ...(p.loot?.length ? { loot: p.loot } : {}) };
  return { ...enc, participantes: enc.participantes.map(x => (x.id === id ? novo : x)) };
}
/** Habilidades próprias de uma criatura (ou `null` para voltar às do Bestiário). Valores fora do esquema mantêm o encontro como estava. */
export function definirHabilidades(enc: Encontro, id: string, habilidades: HabilidadesDaInstancia | null): Encontro {
  const p = enc.participantes.find(x => x.id === id); if (!p) return enc;
  const lida = habilidades === null ? null : lerHabilidades(habilidades); if (habilidades !== null && !lida) return enc;
  const { habilidades: _h, ...resto } = p; void _h;
  return { ...enc, participantes: enc.participantes.map(x => (x.id === id ? { ...resto, ...(lida ? { habilidades: lida } : {}) } : x)) };
}
export function lerHabilidades(v: unknown): HabilidadesDaInstancia | undefined { const r = habilidadesDaInstanciaSchema.safeParse(v); return r.success ? r.data : undefined; }
export const removerParticipante = (enc: Encontro, id: string): Encontro => ({ ...enc, participantes: enc.participantes.filter(x => x.id !== id) });
/** Descrição livre do encontro (até 2000 caracteres); vazia remove o campo. */
// ---------------------------------------------------------------- criaturas individuais do encontro
const baseDoNome = (nome: string) => nome.replace(/ \d+$/, "");
/** Próximo nome livre da base ("Goblin" → "Goblin 1", "Goblin 2"…): um nome sem número conta como o 1. */
/** A primeira criatura sem número vira "Nome 1" quando uma repetida entra: a numeração fica consistente. */
function numerarPrimeira(enc: Encontro, base: string): Encontro {
  if (!enc.participantes.some(p => p.nome === base && p.ref?.tipo !== "npc" && p.ref?.tipo !== "personagem")) return enc;
  return { ...enc, participantes: enc.participantes.map(p => (p.nome === base && p.ref?.tipo !== "npc" && p.ref?.tipo !== "personagem" ? { ...p, nome: `${base} 1` } : p)) };
}
function proximoNumero(enc: Encontro, base: string): number {
  let maior = 0;
  for (const p of enc.participantes) {
    if (p.nome === base) maior = Math.max(maior, 1);
    const m = p.nome.startsWith(base + " ") ? /^(\d+)$/.exec(p.nome.slice(base.length + 1)) : null;
    if (m) maior = Math.max(maior, Number(m[1]));
  }
  return maior + 1;
}
/** Cria `quantidade` criaturas independentes, cada uma com id próprio ("Goblin 1" a "Goblin 5"). A quantidade só existe aqui, na criação. */
export function adicionarCriaturas(enc: Encontro, p: { nome: string; pv?: number; ca?: number; notas?: string; ref?: RefCombate; loot?: ItemLoot[] }, quantidade: number): Encontro {
  const nome = p.nome.trim();
  if (!nome || !Number.isSafeInteger(quantidade) || quantidade < 1 || quantidade > 50 || (p.ref && p.ref.tipo !== "monstro" && quantidade > 1)) return enc;
  const ref = p.ref?.tipo === "monstro" || !p.ref ? p.ref : undefined;
  if (p.ref && p.ref.tipo !== "monstro") return adicionarParticipante(enc, { ...p, quantidade: 1 });   // NPC e personagem são únicos
  let r = numerarPrimeira(enc, baseDoNome(nome)), inicio = proximoNumero(enc, baseDoNome(nome));
  if (quantidade === 1 && inicio === 1) return adicionarParticipante(enc, { ...p, ...(ref ? { ref } : {}), quantidade: 1 });
  for (let i = 0; i < quantidade; i++) {
    const antes = r.participantes.length;
    r = adicionarParticipante(r, { ...p, ...(ref ? { ref } : {}), nome: `${baseDoNome(nome)} ${inicio + i}`.slice(0, 60), quantidade: 1 });
    if (r.participantes.length === antes) return enc;
    if (p.loot?.length) r = { ...r, participantes: r.participantes.map((x, k) => (k === r.participantes.length - 1 ? { ...x, loot: p.loot!.map(l => ({ ...l, id: novoId() })) } : x)) };
  }
  return r;
}
/** Cópia de uma criatura (novo id e nome numerado). NPC e personagem são únicos e não se duplicam. */
export function duplicarParticipante(enc: Encontro, id: string): Encontro {
  const i = enc.participantes.findIndex(x => x.id === id), p = enc.participantes[i];
  if (!p || p.quantidade !== 1 || (p.ref && p.ref.tipo !== "monstro")) return enc;
  const base = baseDoNome(p.nome), { individuais: _i, ...resto } = participanteSemDescobertas(p); void _i;
  if (p.nome === base) { const n = numerarPrimeira(enc, base); return duplicarParticipante(n, n.participantes[i].id); }
  const copia: ParticipanteEncontro = { ...resto, id: novoId(), nome: `${base} ${proximoNumero(enc, base)}`.slice(0, 60), ...(resto.loot ? { loot: resto.loot.map(l => ({ ...l, id: novoId() })) } : {}) };
  return { ...enc, participantes: [...enc.participantes.slice(0, i + 1), copia, ...enc.participantes.slice(i + 1)] };
}
/** Um grupo antigo (quantidade > 1) vira criaturas individuais, com o que já tinham personalizado. Só antes de o encontro ter estado atual. */
export function separarGrupo(enc: Encontro, id: string): Encontro {
  const i = enc.participantes.findIndex(x => x.id === id), p = enc.participantes[i];
  if (!p || p.quantidade < 2 || enc.atual) return enc;
  const individuais = Array.from({ length: p.quantidade }, (_, k): ParticipanteEncontro => {
    const c = configurarCriatura(p, k + 1), { individuais: _i, quantidade: _q, loot: _l, pv: _p, ca: _c, notas: _n, nome: _nm, ...base } = p; void _i; void _q; void _l; void _p; void _c; void _n; void _nm;
    return { ...base, id: k === 0 ? p.id : novoId(), nome: c.nome ?? `${p.nome} ${k + 1}`, quantidade: 1, ...(c.pv ? { pv: c.pv } : {}), ...(c.ca ? { ca: c.ca } : {}), ...(c.notas ? { notas: c.notas } : {}), ...(c.obtencao ? { obtencao: c.obtencao } : {}), ...(c.loot?.length ? { loot: c.loot.map(l => ({ ...l, id: novoId() })) } : {}) };
  });
  return { ...enc, participantes: [...enc.participantes.slice(0, i), ...individuais, ...enc.participantes.slice(i + 1)] };
}
/** Muda PV e/ou CA de várias criaturas de uma vez (nulo remove o valor). Valores inválidos não mudam nada. */
export function editarVarios(enc: Encontro, ids: readonly string[], v: { pv?: number | null; ca?: number | null }): Encontro {
  let r = enc;
  for (const id of ids) { const novo = editarParticipante(r, id, { ...(v.pv !== undefined ? { pv: v.pv } : {}), ...(v.ca !== undefined ? { ca: v.ca } : {}) }); if (novo === r && enc.participantes.some(x => x.id === id)) return enc; r = novo; }
  return r;
}
export const removerVarios = (enc: Encontro, ids: readonly string[]): Encontro => ({ ...enc, participantes: enc.participantes.filter(x => !ids.includes(x.id)) });
/** Acrescenta (ou, com `substituir`, troca) o loot de várias criaturas; cada uma recebe itens com ids próprios. */
export function lootEmVarios(enc: Encontro, ids: readonly string[], itens: readonly ItemLoot[], substituir = false): Encontro {
  const dar = () => semDescobertas(itens).map(l => ({ ...l, id: novoId() }));
  return { ...enc, participantes: enc.participantes.map(x => {
    if (!ids.includes(x.id)) return x;
    const loot = substituir ? dar() : [...(x.loot ?? []), ...dar()], { loot: _l, ...resto } = x; void _l;
    return loot.length ? { ...resto, loot } : resto;
  }) };
}
export function definirDescricao(enc: Encontro, descricao: string): Encontro {
  const { descricao: _antiga, ...resto } = enc; void _antiga;
  const d = textoOpc(descricao, 2000); return d ? { ...resto, descricao: d } : resto;
}
/** Cópia independente (novos ids) com nome "… (cópia)". */
export const duplicarEncontro = (enc: Encontro): Encontro => ({ id: novoId(), nome: `${enc.nome} (cópia)`.slice(0, 80), ...(enc.descricao ? { descricao: enc.descricao } : {}), ...(enc.recompensas?.length ? { recompensas: semDescobertas(enc.recompensas).map(i => ({ ...i })) } : {}), ...(enc.recipientes?.length ? { recipientes: enc.recipientes.map(r => ({ ...r, id: novoId(), itens: semDescobertas(r.itens).map(i => ({ ...i })) })) } : {}), ...(enc.armazenamentos?.length ? { armazenamentos: [...enc.armazenamentos] } : {}), participantes: enc.participantes.map(p => ({ ...participanteSemDescobertas(structuredClone(p)), id: novoId() })) });
export function renomearEncontro(enc: Encontro, nome: string): Encontro { const n = nome.trim(); return n && n.length <= 80 ? { ...enc, nome: n } : enc; }
/** Configuração efetiva de uma instância; o número permanece estável dentro do grupo. */
export function configurarCriatura(p: ParticipanteEncontro, n: number): PersonalizacaoCriatura {
  return { nome: p.quantidade > 1 ? `${p.nome} ${n}` : p.nome, pv: p.pv, ca: p.ca, notas: p.notas, loot: p.loot, obtencao: p.obtencao, ...p.individuais?.[String(n)] };
}
export function personalizarCriatura(enc: Encontro, id: string, n: number, valores: PersonalizacaoCriatura): Encontro {
  const p = enc.participantes.find(x => x.id === id);
  if (!p || !Number.isInteger(n) || n < 1 || n > p.quantidade) return enc;
  const nome = textoOpc(valores.nome, 60), notas = textoOpc(valores.notas, 500);
  const pv = valores.pv, ca = valores.ca;
  if (pv !== undefined && (!Number.isSafeInteger(pv) || pv < 1)) return enc;
  if (ca !== undefined && (!Number.isSafeInteger(ca) || ca < 1 || ca > 40)) return enc;
  const individual = { ...(nome ? { nome } : {}), ...(pv !== undefined ? { pv } : {}), ...(ca !== undefined ? { ca } : {}), ...(notas ? { notas } : {}), ...(valores.loot !== undefined ? { loot: valores.loot } : {}), ...(valores.obtencao ? { obtencao: valores.obtencao } : {}) };
  return { ...enc, participantes: enc.participantes.map(x => x.id === id ? { ...x, individuais: { ...x.individuais, [String(n)]: individual } } : x) };
}
/** Instância concreta de uma criatura de encontro, pronta para entrar no combate. */
export type InstanciaEncontro = { criaturaId: string; participanteId: string; nome: string; pv?: number; pvMax?: number; ca?: number; notas?: string; iniciativa?: number; condicoes?: string[]; temp?: number; exaustao?: number; modificadores?: ModTemporario[]; ref?: RefCombate };
/** Quem entra no combate: se o encontro já tem estado atual, as criaturas vivas e fora do combate (com os PV atuais); senão, a configuração original expandida em ids estáveis (`<participante>#<n>`). */
export function instanciasParaEnviar(enc: Encontro): InstanciaEncontro[] {
  return enc.participantes.flatMap(p => {
    const doEstado = enc.atual?.criaturas.filter(c => c.participanteId === p.id) ?? [];
    // Recupera instâncias ausentes de encontros gravados antes da correção do envio parcial.
    if (enc.atual) for (let n = 1; n <= p.quantidade; n++) {
      const id = `${p.id}#${n}`, config = configurarCriatura(p, n);
      if (!doEstado.some(c => c.id === id)) doEstado.push({ id, participanteId: p.id, nome: config.nome ?? p.nome, ...(config.pv ? { pv: config.pv, pvMax: config.pv } : {}), situacao: "viva" });
    }
    const candidatos: InstanciaEncontro[] = doEstado.length
      ? doEstado.filter(c => c.situacao === "viva" && !c.noCombate).map(c => {
        const n = Number(c.id.slice(c.id.lastIndexOf("#") + 1)), config = configurarCriatura(p, n);
        return { criaturaId: c.id, participanteId: p.id, nome: c.nome, ...(c.pvMax ? { pv: c.pv ?? c.pvMax, pvMax: c.pvMax } : {}), ca: c.ca ?? config.ca, notas: c.notas ?? config.notas, iniciativa: enc.iniciativas?.[c.id] ?? c.iniciativa, condicoes: c.condicoes, ...(c.temp ? { temp: c.temp } : {}), ...(c.exaustao ? { exaustao: c.exaustao } : {}), ...(c.modificadores ? { modificadores: c.modificadores } : {}), ...(p.ref ? { ref: p.ref } : {}) };
      })
      : Array.from({ length: p.quantidade }, (_, i) => { const config = configurarCriatura(p, i + 1); return { criaturaId: `${p.id}#${i + 1}`, participanteId: p.id, nome: config.nome ?? p.nome, ...(config.pv ? { pv: config.pv, pvMax: config.pv } : {}), ca: config.ca, notas: config.notas, ...((enc.iniciativas?.[`${p.id}#${i + 1}`] ?? p.iniciativa) !== undefined ? { iniciativa: enc.iniciativas?.[`${p.id}#${i + 1}`] ?? p.iniciativa } : {}), ...(p.ref ? { ref: p.ref } : {}) }; });
    return candidatos.filter(c => !enc.selecao || enc.selecao.includes(c.criaturaId)).slice(0, p.quantidade);
  });
}
/** Leva as criaturas do encontro para o combate como inimigos. Preserva quem já está no combate e NUNCA duplica uma criatura já presente (vínculo por ids). */
export function nomeCombatenteDisponivel(e: EstadoCombate, nome: string): string {
  const usados = new Set(e.combatentes.map(c => c.nome.trim().toLocaleLowerCase("pt-BR")));
  if (!usados.has(nome.toLocaleLowerCase("pt-BR"))) return nome;
  const base = nome.replace(/ \d+$/, "");
  let n = 1;
  while (usados.has(`${base} ${n}`.toLocaleLowerCase("pt-BR"))) n++;
  return `${base} ${n}`;
}
export function enviarParaCombate(e: EstadoCombate, enc: Encontro): EstadoCombate {
  // sem ninguém no combate não há turno em andamento: o encontro abre a preparação
  let r: EstadoCombate = e.combatentes.length ? e : { ...e, turno: null, rodada: 1, preparando: true };
  for (const i of instanciasParaEnviar(enc)) {
    if (r.combatentes.some(c => c.encontro?.encontroId === enc.id && c.encontro.criaturaId === i.criaturaId)) continue;
    // uma ficha permanente (personagem ou NPC) não entra duas vezes no mesmo combate
    if (i.ref && i.ref.tipo !== "monstro" && r.combatentes.some(c => c.ref?.tipo === i.ref!.tipo && c.ref.id === i.ref!.id)) continue;
    r = adicionar(r, { nome: nomeCombatenteDisponivel(r, i.nome), iniciativa: i.iniciativa, lado: "inimigo", ca: i.ca, notas: i.notas, condicoes: i.condicoes, temp: i.temp, exaustao: i.exaustao, modificadores: i.modificadores, ...(i.pvMax ? { pv: i.pv, pvMax: i.pvMax } : {}), ...(i.ref ? { ref: i.ref } : {}), encontro: { encontroId: enc.id, criaturaId: i.criaturaId } });
  }
  return r;
}

// ---------------------------------------------------------------- leitura segura do armazenamento (dado de fora nunca é confiável)
const lados: readonly string[] = ["aliado", "inimigo", "neutro"];
function lerVinculo(v: unknown): VinculoEncontro | undefined { return obj(v) && typeof v.encontroId === "string" && v.encontroId && typeof v.criaturaId === "string" && v.criaturaId ? { encontroId: v.encontroId, criaturaId: v.criaturaId } : undefined; }
function lerRef(v: unknown): RefCombate | undefined {
  if (v === undefined) return undefined;
  if (!obj(v) || (v.tipo !== "monstro" && v.tipo !== "personagem" && v.tipo !== "npc") || typeof v.id !== "string" || !v.id.trim() || v.id.length > 128) throw new Error("referência inválida");
  return { tipo: v.tipo, id: v.id };
}
function lerEfeitos(v: unknown): EfeitoCombate[] | undefined {
  if (v === undefined) return undefined;
  if (!Array.isArray(v) || v.length > MAX_EFEITOS) throw new Error("efeitos inválidos");
  const lidos = v.map((x): EfeitoCombate => {
    if (!obj(x) || typeof x.id !== "string" || !x.id || typeof x.nome !== "string" || !x.nome.trim() || x.nome.length > 40) throw new Error("efeito inválido");
    const origem = textoOpc(x.origem, 60), nota = textoOpc(x.nota, 300);
    return { id: x.id, nome: x.nome, ...(origem ? { origem } : {}), ...(typeof x.cd === "number" && Number.isSafeInteger(x.cd) && x.cd >= 1 && x.cd <= 40 ? { cd: x.cd } : {}), ...(typeof x.restantes === "number" && Number.isSafeInteger(x.restantes) && x.restantes >= 1 && x.restantes <= 600 ? { restantes: x.restantes } : {}), ...(nota ? { nota } : {}), ...(x.personalizado === true ? { personalizado: true as const } : {}) };
  });
  return lidos.length ? lidos : undefined;
}
function lerCondicoes(v: unknown): string[] | undefined {
  if (v === undefined) return undefined;
  if (!Array.isArray(v) || v.length > 16 || v.some(x => typeof x !== "string" || !x.trim() || x.length > 40) || new Set(v).size !== v.length) throw new Error("condições inválidas");
  return v.length ? (v as string[]) : undefined;
}
const obj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
export function lerCombate(bruto: string | null): EstadoCombate {
  if (bruto === null) return combateVazio();
  const v: unknown = JSON.parse(bruto);
  if (!obj(v) || !Array.isArray(v.combatentes) || typeof v.rodada !== "number" || !Number.isSafeInteger(v.rodada) || v.rodada < 1) throw new Error("estado de combate inválido");
  const combatentes = v.combatentes.map((c): Combatente => {
    if (!obj(c) || typeof c.id !== "string" || !c.id.trim() || typeof c.nome !== "string" || !c.nome.trim() || (c.iniciativa !== undefined && (typeof c.iniciativa !== "number" || !Number.isFinite(c.iniciativa))) || typeof c.lado !== "string" || !lados.includes(c.lado)) throw new Error("combatente inválido");
    if (c.pvMax !== undefined && (typeof c.pvMax !== "number" || !Number.isSafeInteger(c.pvMax) || c.pvMax < 1)) throw new Error("PV máximo inválido");
    if (c.pv !== undefined && (typeof c.pv !== "number" || !Number.isSafeInteger(c.pv) || c.pv < 0 || c.pvMax === undefined || c.pv > (c.pvMax as number))) throw new Error("PV inválido");
    const pvMax = c.pvMax as number | undefined;
    return { id: c.id, nome: c.nome, ...(typeof c.iniciativa === "number" ? { iniciativa: c.iniciativa } : {}), lado: c.lado as Lado, ...(typeof c.desempate === "number" && Number.isSafeInteger(c.desempate) && c.desempate >= 0 ? { desempate: c.desempate } : {}), ...(pvMax ? { pvMax, pv: typeof c.pv === "number" ? Math.min(pvMax, Math.max(0, c.pv)) : pvMax } : {}), ...(typeof c.ca === "number" && Number.isSafeInteger(c.ca) && c.ca > 0 && c.ca <= 40 ? { ca: c.ca } : {}), ...(textoOpc(c.notas, 500) ? { notas: textoOpc(c.notas, 500) } : {}), ...(lerCondicoes(c.condicoes) ? { condicoes: lerCondicoes(c.condicoes) } : {}), ...(lerRef(c.ref) ? { ref: lerRef(c.ref) } : {}), ...(lerVinculo(c.encontro) ? { encontro: lerVinculo(c.encontro) } : {}), ...(typeof c.temp === "number" && Number.isSafeInteger(c.temp) && c.temp > 0 && c.temp <= 999 ? { temp: c.temp } : {}), ...(lerExaustao(c.exaustao) ? { exaustao: lerExaustao(c.exaustao) } : {}), ...(lerModificadores(c.modificadores).length ? { modificadores: lerModificadores(c.modificadores) } : {}), ...(lerEfeitos(c.efeitos) ? { efeitos: lerEfeitos(c.efeitos) } : {}) };
  });
  if (new Set(combatentes.map(c => c.id)).size !== combatentes.length) throw new Error("ids repetidos");
  const turno = v.preparando === true ? null : typeof v.turno === "string" && combatentes.some(c => c.id === v.turno) ? v.turno : combatentes.length ? ordenar(combatentes)[0].id : null;
  return { combatentes: ordenar(combatentes), turno, rodada: v.rodada, ...(v.preparando === true || combatentes.length === 0 ? { preparando: true } : {}) };
}
function lerIndividuais(v: unknown): Record<string, PersonalizacaoCriatura> | undefined {
  if (!obj(v)) return undefined;
  const resultado: Record<string, PersonalizacaoCriatura> = {};
  for (const [k, x] of Object.entries(v)) {
    if (!/^(?:[1-9]|[1-4][0-9]|50)$/.test(k) || !obj(x)) continue;
    const nome = textoOpc(x.nome, 60), notas = textoOpc(x.notas, 500);
    resultado[k] = { ...(nome ? { nome } : {}), ...(notas ? { notas } : {}), ...(typeof x.pv === "number" && Number.isSafeInteger(x.pv) && x.pv > 0 ? { pv: x.pv } : {}), ...(typeof x.ca === "number" && Number.isSafeInteger(x.ca) && x.ca > 0 && x.ca <= 40 ? { ca: x.ca } : {}), ...(lerObtencao(x.obtencao) ? { obtencao: lerObtencao(x.obtencao) } : {}), ...(Array.isArray(x.loot) ? { loot: lerItensLoot(x.loot) ?? [] } : {}) };
  }
  return resultado;
}
const estadosEncontro: readonly string[] = ["preparado", "em_andamento", "em_combate", "concluido"];
function lerAtual(v: unknown): SituacaoAtual | undefined {
  if (v === undefined) return undefined;
  if (!obj(v) || !Array.isArray(v.criaturas)) throw new Error("estado atual inválido");
  const criaturas = v.criaturas.map((c): CriaturaAtual => {
    if (!obj(c) || typeof c.id !== "string" || !c.id || typeof c.participanteId !== "string" || typeof c.nome !== "string" || !c.nome.trim() || (c.situacao !== "viva" && c.situacao !== "derrotada")) throw new Error("criatura do estado atual inválida");
    const pvMax = typeof c.pvMax === "number" && Number.isSafeInteger(c.pvMax) && c.pvMax > 0 ? c.pvMax : undefined;
    const pv = pvMax && typeof c.pv === "number" && Number.isSafeInteger(c.pv) ? Math.min(pvMax, Math.max(0, c.pv)) : undefined;
    return { id: c.id, participanteId: c.participanteId, nome: c.nome, ...(typeof c.iniciativa === "number" && Number.isFinite(c.iniciativa) ? { iniciativa: c.iniciativa } : {}), ...(lerCondicoes(c.condicoes) ? { condicoes: lerCondicoes(c.condicoes) } : {}), ...(typeof c.ca === "number" && Number.isSafeInteger(c.ca) && c.ca > 0 && c.ca <= 40 ? { ca: c.ca } : {}), ...(textoOpc(c.notas, 500) ? { notas: textoOpc(c.notas, 500) } : {}), ...(pvMax ? { pvMax } : {}), ...(pv !== undefined ? { pv } : {}), ...(typeof c.temp === "number" && Number.isSafeInteger(c.temp) && c.temp > 0 ? { temp: c.temp } : {}), ...(lerExaustao(c.exaustao) ? { exaustao: lerExaustao(c.exaustao) } : {}), ...(lerModificadores(c.modificadores).length ? { modificadores: lerModificadores(c.modificadores) } : {}), situacao: c.situacao, ...(Array.isArray(c.resultadosObtencao) ? { resultadosObtencao: lerResultados(c.resultadosObtencao) } : {}), ...(c.noCombate === true ? { noCombate: true } : {}) };
  });
  if (new Set(criaturas.map(c => c.id)).size !== criaturas.length) throw new Error("criaturas repetidas");
  const loot = lerLinhasLoot(v.loot);
  const distribuicoes = Array.isArray(v.distribuicoes) ? v.distribuicoes.filter((id): id is string => typeof id === "string" && /^[0-9a-f-]{36}$/.test(id)) : [];
  return { criaturas, ...(loot ? { loot } : {}), ...(distribuicoes.length ? { distribuicoes } : {}) };
}
/** Ids de recipientes do Compêndio ligados ao encontro: só texto curto e sem repetição. */
const lerArmazenamentos = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && x.length > 0 && x.length <= 64))].slice(0, 30) : []);
export function lerEncontros(bruto: string | null): Encontro[] {
  if (bruto === null) return [];
  const v: unknown = JSON.parse(bruto);
  if (!Array.isArray(v)) throw new Error("lista de encontros inválida");
  return v.map((e): Encontro => {
    if (!obj(e) || typeof e.id !== "string" || typeof e.nome !== "string" || !Array.isArray(e.participantes)) throw new Error("encontro inválido");
    const estado = estadosEncontro.includes(e.estado as string) ? (e.estado as EstadoEncontro) : undefined, atual = lerAtual(e.atual);
    const recompensas = lerItensLoot(e.recompensas), recipientes = lerRecipientes(e.recipientes);
    return { id: e.id, nome: e.nome, ...(recompensas?.length ? { recompensas } : {}), ...(recipientes?.length ? { recipientes } : {}), ...(lerArmazenamentos(e.armazenamentos).length ? { armazenamentos: lerArmazenamentos(e.armazenamentos) } : {}), ...(estado ? { estado } : {}), ...(atual ? { atual } : {}), ...(textoOpc(e.descricao, 2000) ? { descricao: textoOpc(e.descricao, 2000) } : {}), participantes: e.participantes.map((p): ParticipanteEncontro => {
      if (!obj(p) || typeof p.id !== "string" || typeof p.nome !== "string" || typeof p.quantidade !== "number" || !Number.isSafeInteger(p.quantidade) || p.quantidade < 1 || p.quantidade > 50) throw new Error("participante inválido");
      if (p.pv !== undefined && (typeof p.pv !== "number" || !Number.isSafeInteger(p.pv) || p.pv < 1)) throw new Error("PV inválido");
      return { ...(typeof p.iniciativa === "number" && Number.isSafeInteger(p.iniciativa) ? { iniciativa: p.iniciativa } : {}), ...(lerIndividuais(p.individuais) ? { individuais: lerIndividuais(p.individuais) } : {}), id: p.id, nome: p.nome, quantidade: p.quantidade, ...(typeof p.pv === "number" && p.pv > 0 ? { pv: p.pv } : {}), ...(lerObtencao(p.obtencao) ? { obtencao: lerObtencao(p.obtencao) } : {}), ...(lerHabilidades(p.habilidades) ? { habilidades: lerHabilidades(p.habilidades) } : {}), ...(lerItensLoot(p.loot)?.length ? { loot: lerItensLoot(p.loot) } : {}), ...(typeof p.ca === "number" && Number.isSafeInteger(p.ca) && p.ca > 0 && p.ca <= 40 ? { ca: p.ca } : {}), ...(textoOpc(p.notas, 500) ? { notas: textoOpc(p.notas, 500) } : {}), ...(lerRef(p.ref) ? { ref: lerRef(p.ref) } : {}) };
    }) };
  });
}
export const chaveCombate = (userId: string, campaignId: string) => `compendio5e:iniciativa:${userId}:${campaignId}`;
export const chaveEncontros = (userId: string, campaignId: string) => `compendio5e:encontros:${userId}:${campaignId}`;
