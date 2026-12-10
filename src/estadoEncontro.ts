// Ciclo de vida do encontro (funções puras): configuração original x estado atual, vínculo com o combate, conclusão, restauração e duplicação.
// A configuração original (`participantes`, nome, descrição) nunca é alterada pelo jogo; o que acontece fica em `estado` e `atual`.
import type { CombatenteVivo } from "./vitais/combate";
import { agirNaCriatura, type AcaoCriatura } from "./vitais/criatura";
import { completarLinhas, idLinha, linhasPrevistas, pendenciasLoot, totalDistribuido, type LinhaLoot, participanteSemDescobertas, semDescobertas } from "./loot";
import { duplicarEncontro, instanciasParaEnviar, novoId, type Combatente, type CriaturaAtual, type Encontro, type EstadoCombate, type EstadoEncontro } from "./combate";

export const ROTULO_ESTADO: Record<EstadoEncontro, string> = { preparado: "Preparado", em_andamento: "Em andamento", em_combate: "Em combate", concluido: "Concluído" };
/** Encontros antigos não têm o campo: contam como preparados. */
export const estadoDe = (enc: Encontro): EstadoEncontro => enc.estado ?? "preparado";

/** Pendências que impedem a conclusão automática (hoje: criaturas vivas; a entrega de loot acrescenta itens não resolvidos aqui). */
export function pendencias(enc: Encontro): string[] {
  const vivas = enc.atual?.criaturas.filter(c => c.situacao === "viva").length ?? 0;
  return [...(vivas ? [`${vivas} criatura(s) viva(s)`] : []), ...pendenciasLoot(enc)];
}
/** Aplica alterações explícitas à configuração durante o encontro, preservando o que já foi movimentado. */
export function normalizarLoot(enc: Encontro, anterior?: Encontro): Encontro {
  if (!enc.atual) return enc;
  const existentes = enc.atual.loot;
  let loot = completarLinhas(enc);
  if (anterior?.atual && existentes) {
    const antes = new Map(linhasPrevistas(anterior).map(l => [l.id, l]));
    const agora = new Map(linhasPrevistas(enc).map(l => [l.id, l]));
    let mudou = false;
    const atualizadas = loot.flatMap(l => {
      const original = antes.get(l.id), proxima = agora.get(l.id);
      if (!original || (proxima && original.quantidade === proxima.quantidade && original.baseItemId === proxima.baseItemId && original.cd === proxima.cd)) return [l];
      const movimentado = Math.max(l.coletada, l.distribuida);
      const quantidade = Math.max(proxima?.quantidade ?? 0, movimentado);
      mudou = true;
      if (!quantidade) return [];
      if (movimentado || !proxima) return [{ ...l, quantidade, ...(proxima ? { cd: proxima.cd } : {}) }];
      return [{ ...proxima, encontrado: l.encontrado }];
    });
    if (mudou) loot = atualizadas;
  }
  return loot === existentes || (loot.length === 0 && !existentes) ? enc : { ...enc, atual: { ...enc.atual, loot } };
}

/** Estado atual novo, a partir da configuração original: todas vivas, com ids estáveis. */
function criaturasIniciais(enc: Encontro): CriaturaAtual[] {
  return instanciasParaEnviar({ ...enc, atual: undefined }).map(i => ({ id: i.criaturaId, participanteId: i.participanteId, nome: i.nome, ca: i.ca, notas: i.notas, ...(i.pvMax ? { pv: i.pvMax, pvMax: i.pvMax } : {}), situacao: "viva" as const }));
}

/** Registra no encontro o que foi enviado ao combate (criaturas marcadas "no combate") e o põe "em combate". `selecionado` é o encontro filtrado que foi enviado. */
export function marcarEnviado(enc: Encontro, selecionado: Encontro): Encontro {
  const novas = instanciasParaEnviar({ ...selecionado, atual: enc.atual });
  if (!novas.length) return enc;
  const criaturas = [...(enc.atual?.criaturas ?? [])];
  // Completa também encontros antigos que registraram somente um envio parcial.
  for (const c of criaturasIniciais(enc)) if (!criaturas.some(x => x.id === c.id)) criaturas.push(c);
  for (const i of novas) {
    const k = criaturas.findIndex(c => c.id === i.criaturaId);
    if (k >= 0) criaturas[k] = { ...criaturas[k], iniciativa: i.iniciativa ?? 0, noCombate: true };
    else criaturas.push({ id: i.criaturaId, participanteId: i.participanteId, nome: i.nome, ca: i.ca, notas: i.notas, ...(i.pvMax ? { pv: i.pv ?? i.pvMax, pvMax: i.pvMax } : {}), situacao: "viva", iniciativa: i.iniciativa ?? 0, noCombate: true });
  }
  return normalizarLoot({ ...enc, estado: "em_combate", atual: { ...enc.atual, criaturas } });
}

/** Atualiza o estado atual a partir do combate (PV, derrotados, quem saiu). Com `encerrado`, o combate acabou: ninguém continua "no combate".
 *  Conclui sozinho só se não restar pendência; senão fica "em andamento". Nunca mexe na configuração original. */
export function sincronizarComCombate(enc: Encontro, combate: Omit<EstadoCombate, "combatentes"> & { combatentes: CombatenteVivo[] }, encerrado = false): Encontro {
  if (!enc.atual) return enc;
  const criaturas = enc.atual.criaturas.map((c): CriaturaAtual => {
    const { noCombate: _n, ...base } = c; void _n;
    const k = combate.combatentes.find(x => x.encontro?.encontroId === enc.id && x.encontro.criaturaId === c.id);
    if (!k) return base;
    const pvMax = k.pvMax ?? c.pvMax, pv = k.pv ?? c.pv;
    // o combate é a fonte enquanto a criatura está nele: o que ele não tem (temporários, exaustão, modificadores) sai do encontro
    const { temp: _temp, exaustao: _exaustao, modificadores: _modificadores, ...semCombate } = base; void _temp; void _exaustao; void _modificadores;
    return { ...semCombate, ...(k.temp ? { temp: k.temp } : {}), ...(k.exaustao ? { exaustao: k.exaustao } : {}), ...(k.modificadores?.length ? { modificadores: k.modificadores } : {}), nome: k.nome || c.nome, iniciativa: k.iniciativa, condicoes: k.condicoes, ca: k.ca ?? c.ca, notas: k.notas ?? c.notas, ...(pvMax ? { pvMax } : {}), ...(pv !== undefined ? { pv } : {}), situacao: pvMax && pv === 0 ? "derrotada" : "viva", ...(encerrado ? {} : { noCombate: true as const }) };
  });
  const novo: Encontro = { ...enc, atual: { ...enc.atual, criaturas } };
  if (estadoDe(enc) !== "em_combate" || criaturas.some(c => c.noCombate)) return novo;
  return { ...novo, estado: pendencias(novo).length ? "em_andamento" : "concluido" };
}

/** Altera o estado de combate de UMA criatura do encontro (criando o estado atual, se ainda não houver, sem iniciar o encontro). */
export function agirNoEncontro(enc: Encontro, criaturaId: string, acao: AcaoCriatura): Encontro {
  const base = garantirAtual(enc);
  if (!base.atual?.criaturas.some(c => c.id === criaturaId)) return enc;
  return { ...base, atual: { ...base.atual, criaturas: base.atual.criaturas.map((c): CriaturaAtual => {
    if (c.id !== criaturaId) return c;
    const n = agirNaCriatura(c, acao);
    return { ...n, situacao: n.pvMax && n.pv === 0 ? "derrotada" : "viva" };
  }) } };
}

/** A criatura do encontro passa a mostrar o que acabou de ser gravado no combate (só ela; as demais não são tocadas). */
export function espelharDoCombate(enc: Encontro, criaturaId: string, k: Combatente): Encontro {
  if (!enc.atual) return enc;
  return { ...enc, atual: { ...enc.atual, criaturas: enc.atual.criaturas.map((c): CriaturaAtual => {
    if (c.id !== criaturaId) return c;
    const { temp: _temp, exaustao: _exaustao, modificadores: _modificadores, condicoes: _condicoes, ...resto } = c; void _temp; void _exaustao; void _modificadores; void _condicoes;
    const pv = k.pv ?? c.pv;
    return { ...resto, ...(pv !== undefined ? { pv } : {}), ...(k.temp ? { temp: k.temp } : {}), ...(k.exaustao ? { exaustao: k.exaustao } : {}), ...(k.modificadores?.length ? { modificadores: k.modificadores } : {}), ...(k.condicoes?.length ? { condicoes: k.condicoes } : {}), situacao: resto.pvMax && pv === 0 ? "derrotada" : "viva" };
  }) } };
}

/** Cria o estado atual SEM iniciar nada (o encontro continua "Preparado"): é o que o servidor exige para distribuir tesouro antes, durante ou depois do combate. */
export const garantirAtual = (enc: Encontro): Encontro => (enc.atual ? enc : normalizarLoot({ ...enc, atual: { criaturas: criaturasIniciais(enc) } }));

/** Começa o encontro sem combate (sala, exploração, armadilha, cena narrativa). */
export function iniciarSemCombate(enc: Encontro): Encontro {
  return estadoDe(enc) === "preparado" ? normalizarLoot({ ...enc, estado: "em_andamento", atual: enc.atual ?? { criaturas: criaturasIniciais(enc) } }) : enc;
}
/** Conclusão manual (com ou sem combate). Bloqueada durante combate ativo. */
export const concluirEncontro = (enc: Encontro): Encontro => (estadoDe(enc) === "em_combate" ? enc : { ...enc, estado: "concluido" });
/** Reabre um encontro concluído como "em andamento" (o estado atual é mantido). */
export const reabrirEncontro = (enc: Encontro): Encontro => (estadoDe(enc) === "concluido" ? normalizarLoot({ ...enc, estado: "em_andamento", atual: enc.atual ?? { criaturas: criaturasIniciais(enc) } }) : enc);
/** Volta ao estado original: descarta só o estado atual. Bloqueada durante combate ativo. (Itens já entregues a personagens não são desfeitos.) */
export function restaurarOriginal(enc: Encontro): Encontro {
  if (estadoDe(enc) === "em_combate") return enc;
  const { atual: _a, estado: _e, ...resto } = enc; void _a; void _e;
  return { ...resto, estado: "preparado" };
}
export const podeRestaurar = (enc: Encontro) => estadoDe(enc) !== "em_combate" && (estadoDe(enc) !== "preparado" || !!enc.atual);

/** Cópia do estado atual: novos ids de encontro, participantes e criaturas (as referências internas são remapeadas); nunca "em combate". */
export function duplicarEstadoAtual(enc: Encontro): Encontro {
  if (!enc.atual) return duplicarEncontro(enc);
  const ids = new Map(enc.participantes.map(p => [p.id, novoId()] as const)), recs = new Map((enc.recipientes ?? []).map(r => [r.id, novoId()] as const)), criat = new Map<string, string>();
  const criaturas = enc.atual.criaturas.map((c): CriaturaAtual => {
    const antigo = c.participanteId, novo = ids.get(antigo) ?? novoId();
    const { noCombate: _n, ...resto } = c; void _n;
    const id = c.id.startsWith(`${antigo}#`) ? `${novo}${c.id.slice(antigo.length)}` : novoId(); criat.set(c.id, id);
    return { ...resto, participanteId: novo, id };
  });
  const loot = enc.atual.loot && semDescobertas(enc.atual.loot).map((l): LinhaLoot => {
    const origem = l.origem.tipo === "criatura" ? { tipo: "criatura" as const, criaturaId: criat.get(l.origem.criaturaId) ?? l.origem.criaturaId }
      : l.origem.tipo === "recipiente" ? { tipo: "recipiente" as const, recipienteId: recs.get(l.origem.recipienteId) ?? l.origem.recipienteId } : l.origem;
    return { ...l, origem, id: idLinha(origem, l.lootId) };
  });
  const estado: EstadoEncontro = estadoDe(enc) === "concluido" ? "concluido" : "em_andamento";
  return { ...enc, id: novoId(), nome: `${enc.nome} (estado atual)`.slice(0, 80), estado, participantes: enc.participantes.map(p => ({ ...participanteSemDescobertas(p), id: ids.get(p.id)! })),
    ...(enc.recipientes ? { recipientes: enc.recipientes.map(r => ({ ...r, id: recs.get(r.id)!, itens: semDescobertas(r.itens).map(i => ({ ...i })) })) } : {}), ...(enc.recompensas ? { recompensas: semDescobertas(enc.recompensas) } : {}), atual: { criaturas, ...(loot ? { loot } : {}) } };
}
/** Aviso para a confirmação de "restaurar": o que continua com os personagens. */
export const avisoEntregas = (enc: Encontro) => (totalDistribuido(enc) ? ` ${totalDistribuido(enc)} linha(s) de tesouro já distribuída(s) continuam com os personagens: restaurar não desfaz entregas.` : "");
