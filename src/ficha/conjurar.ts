// Conjuração (D&D 5e, 2014) sobre os MESMOS recursos da ficha: espaços, Magia de Pacto, usos raciais, ritual e concentração única.
import { niveisPorClasse } from "../criador/classes-do-personagem";
import type { CharacterDraft, CharacterSheet } from "../rules/character-domain";
import { concentrarEm } from "./acoesDeClasse";
import { registrarMovimento, usarRecurso } from "./estadoJogo";
import { dadosDaMagia, type MagiaDaFicha } from "./regrasFicha";

export type Forma = { id: string; rotulo: string; recurso?: string; circulo: number; disponivel: boolean };
export type Espaco = { id: string; circulo: number; pacto: boolean };

export const espacosDaFicha = (sheet: CharacterSheet): Espaco[] => Object.keys(sheet.resources).filter(id => id.startsWith("spell-slot-"))
  .map(id => ({ id, circulo: Number(id.split("-").pop()), pacto: id.includes("-pacto-") })).sort((a, b) => Number(a.pacto) - Number(b.pacto) || a.circulo - b.circulo);

const RACIAL: Record<string, string> = { "hellish-rebuke": "infernal-rebuke", darkness: "infernal-darkness" };
const DROW: Record<string, string> = { "faerie-fire": "drow-faerie-fire", darkness: "drow-darkness" };
const FADA: Record<string, string> = { "faerie-fire": "fairy-faerie-fire", "enlarge-reduce": "fairy-enlarge" };
const COM_RITUAL = new Set(["bard", "cleric", "druid", "wizard"]);
export const pedeConcentracao = (item: MagiaDaFicha) => /concentra/i.test(dadosDaMagia(item.magia).duracao ?? "");

/** Maneiras de conjurar esta magia, da mais barata para a mais cara. */
export function formasDeConjurar(draft: CharacterDraft, sheet: CharacterSheet, item: MagiaDaFicha): Forma[] {
  const { magia } = item, formas: Forma[] = [], resta = (id: string) => (sheet.resources[id]?.remaining ?? 0) > 0;
  if (magia.level === 0) return [{ id: "truque", rotulo: "Truque", circulo: 0, disponivel: true }];
  const racial = draft.raceId === "drow" ? DROW[magia.id] : draft.raceId === "fairy" ? FADA[magia.id] : RACIAL[magia.id];
  if (item.origem.includes("raça") && racial && sheet.resources[racial]) formas.push({ id: racial, rotulo: "Uso racial", recurso: racial, circulo: magia.level, disponivel: resta(racial) });
  if (item.concedida) formas.push({ id: "concessao", rotulo: "Pela concessão (sem espaço)", circulo: magia.level, disponivel: true });
  for (const e of espacosDaFicha(sheet).filter(e => e.circulo >= magia.level)) formas.push({ id: e.id, rotulo: `${e.circulo}º círculo${e.pacto ? " (pacto)" : ""}`, recurso: e.id, circulo: e.circulo, disponivel: resta(e.id) });
  if (magia.ritual && niveisPorClasse(draft).some(c => COM_RITUAL.has(c.classId))) formas.push({ id: "ritual", rotulo: "Ritual (+10 min, sem espaço)", circulo: magia.level, disponivel: true });
  return formas;
}

export type Conjuracao = { ok: true; draft: CharacterDraft; texto: string } | { ok: false; motivo: string };
/** Gasta o que a forma escolhida pede e inicia a concentração quando a magia exige (encerrando a anterior). */
export function conjurar(draft: CharacterDraft, sheet: CharacterSheet, item: MagiaDaFicha, formaId: string): Conjuracao {
  const forma = formasDeConjurar(draft, sheet, item).find(f => f.id === formaId);
  if (!forma?.disponivel) return { ok: false, motivo: `Sem espaço ou uso disponível para ${item.magia.name}.` };
  let d = forma.recurso ? usarRecurso(draft, sheet, forma.recurso, 1) : draft, texto = `${item.magia.name} conjurada${forma.circulo ? ` (${forma.id === "ritual" ? "ritual" : `${forma.circulo}º círculo`})` : ""}.`;
  d = registrarMovimento(d, texto.slice(0, -1));
  if (pedeConcentracao(item)) { const c = concentrarEm(d, item.magia.name); d = c.draft; texto += c.encerrou ? ` Concentração em ${c.encerrou} encerrada.` : " Concentração iniciada."; }
  return { ok: true, draft: d, texto };
}

/** Dados de dano de um truque crescem nos níveis 5, 11 e 17 (Rajada Mística ganha feixes, não dados). */
export function danoNoNivel(item: MagiaDaFicha, dano: string | null, nivel: number): string | null {
  if (!dano || item.magia.level !== 0 || item.magia.id === "eldritch-blast") return dano;
  const vezes = 1 + Number(nivel >= 5) + Number(nivel >= 11) + Number(nivel >= 17);
  return dano.replace(/(\d+)d/, (_, n: string) => `${Number(n) * vezes}d`);
}
