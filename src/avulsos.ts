// Quem entra no combate direto pela Iniciativa passa a pertencer ao encontro, para não sumir ao finalizar.
import { novoId, type Combatente, type CriaturaAtual, type Encontro, type EstadoCombate, type ParticipanteEncontro } from "./combate";

/** Aliados e fichas de personagem têm estado próprio; só adversários e neutros viram parte do encontro. */
const adotavel = (c: Combatente) => !c.encontro && c.lado !== "aliado" && c.ref?.tipo !== "personagem";

const criaturaDe = (c: Combatente, participanteId: string): CriaturaAtual => ({ id: `${participanteId}#1`, participanteId, nome: c.nome, iniciativa: c.iniciativa, noCombate: true,
  ...(c.ca !== undefined ? { ca: c.ca } : {}), ...(c.notas ? { notas: c.notas } : {}), ...(c.condicoes ? { condicoes: c.condicoes } : {}),
  ...(c.pvMax ? { pv: c.pv ?? c.pvMax, pvMax: c.pvMax } : {}), situacao: c.pvMax && (c.pv ?? c.pvMax) <= 0 ? "derrotada" : "viva" });
const participanteDe = (c: Combatente, id: string): ParticipanteEncontro => ({ id, nome: c.nome, quantidade: 1,
  ...(c.pvMax ? { pv: c.pvMax } : {}), ...(c.ca !== undefined ? { ca: c.ca } : {}), ...(c.notas ? { notas: c.notas } : {}), ...(c.ref ? { ref: c.ref } : {}) });

/** O encontro que recebe quem chegou: só quando há um único encontro neste combate. */
export function encontroDoCombate(encontros: readonly Encontro[], combate: EstadoCombate): Encontro | undefined {
  const ids = new Set(combate.combatentes.flatMap(c => (c.encontro ? [c.encontro.encontroId] : [])));
  return ids.size === 1 ? encontros.find(e => ids.has(e.id) && !!e.atual) : undefined;
}

/** Nada a fazer devolve `undefined`. Os ids derivam do combatente, então repetir não duplica. */
export function adotarAvulsos(encontros: readonly Encontro[], combate: EstadoCombate, chegaram: ReadonlySet<string>): { encontro: Encontro; vinculos: Map<string, string> } | undefined {
  const enc = encontroDoCombate(encontros, combate), novos = combate.combatentes.filter(c => chegaram.has(c.id) && adotavel(c));
  if (!enc || !novos.length) return undefined;
  const participantes = [...enc.participantes], criaturas = [...enc.atual!.criaturas], vinculos = new Map<string, string>();
  for (const c of novos) {
    const pid = `av-${c.id}`;
    vinculos.set(c.id, `${pid}#1`);
    if (!participantes.some(p => p.id === pid)) participantes.push(participanteDe(c, pid));
    if (!criaturas.some(x => x.id === `${pid}#1`)) criaturas.push(criaturaDe(c, pid));
  }
  return { encontro: { ...enc, participantes, atual: { ...enc.atual!, criaturas } }, vinculos };
}

/** Um combate montado sem encontro, guardado como encontro em andamento (com os PV e derrotados). */
export function encontroDoCombateAvulso(combate: EstadoCombate, nome: string): Encontro | undefined {
  const quem = combate.combatentes.filter(adotavel);
  if (!quem.length) return undefined;
  const pares = quem.map(c => { const pid = novoId(); return [participanteDe(c, pid), { ...criaturaDe(c, pid), noCombate: false }] as const; });
  return { id: novoId(), nome, estado: "em_andamento", participantes: pares.map(p => p[0]), atual: { criaturas: pares.map(p => p[1]) } };
}
